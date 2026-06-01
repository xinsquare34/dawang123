import { validateOHLCVData } from "./dataQuality.ts";
import { auditRebateDependency } from "./feeRebateModel.ts";
import { computeHedgeBook } from "./hedgeBook.ts";
import { computeIndicators } from "./indicators.ts";
import { closePosition, exitReason, simulateEntry, updateTrailing } from "./marketSimulator.ts";
import { equityToDrawdown, returnsFromEquity, sharpeFromReturns, sortinoFromReturns, tradeStats } from "./metrics.ts";
import { detectMarketRegime } from "./regime.ts";
import { validateSafetyBoundary } from "./safety.ts";
import { evaluateHedgeVolCapture } from "./strategies/hedgeVolCapture.ts";
import { DEFAULT_MEAN_REVERSION_PARAMS, generateMeanReversionSignals } from "./strategies/meanReversion.ts";
import { DEFAULT_TREND_PARAMS, finalTrendStopLossPct, generateTrendMomentumSignals } from "./strategies/trendMomentum.ts";
import { actionForSide, applyTradeRecord, createDefaultVirtualAccounts, markToMarket, validateAccountAction } from "./virtualAccounts.ts";
import type { BacktestOptions, MarketRegime, OHLCVBar, PerformanceReport, Position, StrategySignal, TradeRecord, VirtualAccount, Verdict } from "./types.ts";

export const DEFAULT_BACKTEST_OPTIONS: BacktestOptions = {
  strategyId: "trend_momentum",
  initialBalance: 10000,
  makerFeeRate: 0.0002,
  takerFeeRate: 0.0005,
  rebateRate: 0.6,
  slippagePct: 0.0005,
  fundingRate: 0,
  riskPerTradePct: 0.1,
  maxBarsInTrade: 12,
  dataSource: "real_ohlcv"
};

function reportParams(options: BacktestOptions): Record<string, number | string | boolean> {
  const { strategyParams, ...base } = options;
  return { ...base, ...(strategyParams ?? {}) };
}

function emptyReport(input: {
  options: BacktestOptions;
  verdict: Verdict;
  reasons: string[];
}): PerformanceReport {
  const { accountA, accountB } = createDefaultVirtualAccounts(input.options.initialBalance);
  return {
    strategyId: input.options.strategyId,
    dataSource: input.options.dataSource ?? "real_ohlcv",
    params: reportParams(input.options),
    grossPnL: 0,
    feePaid: 0,
    rebateReceived: 0,
    effectiveFee: 0,
    slippageCost: 0,
    fundingCost: 0,
    withoutRebatePnL: 0,
    netPnLAfterAllCosts: 0,
    grossReturn: 0,
    netReturn: 0,
    netReturnAfterFee: 0,
    netReturnAfterRebate: 0,
    netReturnAfterSlippage: 0,
    netReturnAfterFunding: 0,
    maxDrawdown: 0,
    winRate: 0,
    profitFactor: 0,
    expectancy: 0,
    sharpe: 0,
    sortino: 0,
    tradeCount: 0,
    avgHoldBars: 0,
    avgWin: 0,
    avgLoss: 0,
    maxConsecutiveLosses: 0,
    feePnLShare: 0,
    rebateDependencyScore: 0,
    hedgeEffectiveness: 1,
    netExposureAvg: 0,
    netExposureMax: 0,
    verdict: input.verdict,
    reasons: input.reasons,
    equityCurve: [input.options.initialBalance * 2],
    drawdownCurve: [0],
    tradeJournal: [],
    hedgeBook: computeHedgeBook(accountA, accountB),
    safety: validateSafetyBoundary()
  };
}

function trendParamsFromOptions(options: BacktestOptions): typeof DEFAULT_TREND_PARAMS {
  const params = options.strategyParams ?? {};
  const emaFast = params.emaFast === 10 || params.emaFast === 20 ? params.emaFast : DEFAULT_TREND_PARAMS.emaFast;
  const emaSlow = params.emaSlow === 50 || params.emaSlow === 100 ? params.emaSlow : DEFAULT_TREND_PARAMS.emaSlow;
  return {
    emaFast,
    emaSlow,
    adxThreshold: params.adx ?? DEFAULT_TREND_PARAMS.adxThreshold,
    volumeRatioThreshold: params.volumeRatio ?? DEFAULT_TREND_PARAMS.volumeRatioThreshold,
    stopLossPct: params.stoploss ?? DEFAULT_TREND_PARAMS.stopLossPct,
    takeProfitPct: params.takeprofit ?? DEFAULT_TREND_PARAMS.takeProfitPct
  };
}

function meanParamsFromOptions(options: BacktestOptions): typeof DEFAULT_MEAN_REVERSION_PARAMS {
  const params = options.strategyParams ?? {};
  return {
    rsiLow: params.rsiLow ?? DEFAULT_MEAN_REVERSION_PARAMS.rsiLow,
    rsiHigh: params.rsiHigh ?? DEFAULT_MEAN_REVERSION_PARAMS.rsiHigh,
    vwapDeviationSigma: params.vwapDeviation ?? DEFAULT_MEAN_REVERSION_PARAMS.vwapDeviationSigma,
    stopLossPct: params.stoploss ?? DEFAULT_MEAN_REVERSION_PARAMS.stopLossPct,
    takeProfitPct: params.takeprofit ?? DEFAULT_MEAN_REVERSION_PARAMS.takeProfitPct
  };
}

function signalsForStrategy(options: BacktestOptions, bars: OHLCVBar[], regimes: MarketRegime[]): StrategySignal[] {
  const indicators = computeIndicators(bars);
  if (options.strategyId === "mean_reversion") {
    return generateMeanReversionSignals({ bars, indicators, regimes, params: meanParamsFromOptions(options) });
  }
  if (options.strategyId === "trend_momentum") {
    return generateTrendMomentumSignals({ bars, indicators, regimes, params: trendParamsFromOptions(options) });
  }
  return [];
}

function closeAccountPositions(input: {
  account: VirtualAccount;
  bar: OHLCVBar;
  barIndex: number;
  config: BacktestOptions;
  maxBarsInTrade: number;
}): VirtualAccount {
  let account = input.account;
  const remaining: Position[] = [];
  for (const original of account.openPositions) {
    const position = updateTrailing(original, input.bar);
    const reason = exitReason(position, input.bar, input.barIndex, input.maxBarsInTrade);
    if (!reason) {
      remaining.push(position);
      continue;
    }
    const trade = closePosition({
      position,
      exitBar: input.bar,
      exitBarIndex: input.barIndex,
      accountId: account.id,
      reason,
      config: {
        takerFeeRate: input.config.takerFeeRate,
        rebateRate: input.config.rebateRate,
        slippagePct: input.config.slippagePct,
        fundingRate: input.config.fundingRate,
        barsPerFundingPeriod: 480
      }
    });
    account = applyTradeRecord({ ...account, openPositions: remaining }, trade);
  }
  return { ...account, openPositions: remaining };
}

function enterSignal(input: {
  account: VirtualAccount;
  signal: StrategySignal;
  entryBar: OHLCVBar;
  entryBarIndex: number;
  options: BacktestOptions;
  stopLossPct: number;
  takeProfitPct: number;
  maxOpenPositions: number;
}): VirtualAccount {
  if (input.signal.action !== "simulate_observe") return input.account;
  if (input.account.openPositions.length >= input.maxOpenPositions) return input.account;
  validateAccountAction(input.account, actionForSide(input.signal.side, false));
  const notional = Math.max(0, input.account.equity * input.options.riskPerTradePct);
  const entry = simulateEntry({
    side: input.signal.side,
    bar: input.entryBar,
    barIndex: input.entryBarIndex,
    notional,
    stopLossPct: input.stopLossPct,
    takeProfitPct: input.takeProfitPct,
    trailingStartPct: input.options.strategyId === "mean_reversion" ? 0.02 : 0.02,
    trailingCallbackPct: input.options.strategyId === "mean_reversion" ? 0.006 : 0.008,
    config: {
      takerFeeRate: input.options.takerFeeRate,
      rebateRate: input.options.rebateRate,
      slippagePct: input.options.slippagePct,
      fundingRate: input.options.fundingRate,
      barsPerFundingPeriod: 480
    }
  });
  return { ...input.account, openPositions: [...input.account.openPositions, entry.position] };
}

export function runBacktest(bars: OHLCVBar[], partialOptions: Partial<BacktestOptions> = {}): PerformanceReport {
  const options: BacktestOptions = { ...DEFAULT_BACKTEST_OPTIONS, ...partialOptions };
  const safety = validateSafetyBoundary();
  if (safety.blocked) return emptyReport({ options, verdict: "reject", reasons: ["safety boundary blocked"] });

  const quality = validateOHLCVData(bars);
  if (quality.dataCompletenessScore < 80 || quality.verdict === "reject") {
    return emptyReport({ options, verdict: "needs_more_data", reasons: ["data quality below 80; backtest blocked"] });
  }

  const indicators = computeIndicators(bars);
  const regimes = bars.map((_, index) => detectMarketRegime(bars, indicators, index));
  const baseSignals = signalsForStrategy(options, bars, regimes);
  const signalByEntryBar = new Map<number, StrategySignal[]>();
  for (const signal of baseSignals) {
    if (signal.action === "simulate_observe") {
      const entryBar = signal.barIndex + 1;
      signalByEntryBar.set(entryBar, [...(signalByEntryBar.get(entryBar) ?? []), signal]);
    }
  }

  let { accountA, accountB } = createDefaultVirtualAccounts(options.initialBalance);
  const equityCurve: number[] = [accountA.equity + accountB.equity];
  const netExposureSnapshots: number[] = [];
  const maxBarsInTrade = options.maxBarsInTrade ?? 12;

  for (let index = 1; index < bars.length; index += 1) {
    const bar = bars[index];
    if (!bar) continue;

    accountA = closeAccountPositions({ account: accountA, bar, barIndex: index, config: options, maxBarsInTrade });
    accountB = closeAccountPositions({ account: accountB, bar, barIndex: index, config: options, maxBarsInTrade });

    if (options.strategyId === "hedge_vol_capture") {
      const hedgeBook = computeHedgeBook(accountA, accountB);
      const decision = evaluateHedgeVolCapture({
        bar,
        barIndex: index,
        indicators,
        regime: regimes[index] ?? regimes.at(-1)!,
        hedgeBook
      });
      if (decision.action === "simulate_observe" && accountA.openPositions.length === 0 && accountB.openPositions.length === 0) {
        const longSignal: StrategySignal = {
          barIndex: index,
          side: "long",
          action: "simulate_observe",
          strategyId: "hedge_vol_capture",
          confidence: 0.65,
          reason: "virtual hedge volatility capture observation"
        };
        const shortSignal: StrategySignal = { ...longSignal, side: "short" };
        accountA = enterSignal({ account: accountA, signal: longSignal, entryBar: bar, entryBarIndex: index, options, stopLossPct: 0.015, takeProfitPct: 0.01, maxOpenPositions: 1 });
        accountB = enterSignal({ account: accountB, signal: shortSignal, entryBar: bar, entryBarIndex: index, options, stopLossPct: 0.015, takeProfitPct: 0.01, maxOpenPositions: 1 });
      }
    } else {
      const signals = signalByEntryBar.get(index) ?? [];
      for (const signal of signals) {
        const atrPct = indicators.atrPct[signal.barIndex] ?? null;
        const trendParams = trendParamsFromOptions(options);
        const meanParams = meanParamsFromOptions(options);
        const stopLossPct = signal.strategyId === "trend_momentum" ? finalTrendStopLossPct(atrPct, trendParams.stopLossPct) : meanParams.stopLossPct;
        const takeProfitPct = signal.strategyId === "trend_momentum" ? trendParams.takeProfitPct : meanParams.takeProfitPct;
        if (signal.side === "long") {
          accountA = enterSignal({ account: accountA, signal, entryBar: bar, entryBarIndex: index, options, stopLossPct, takeProfitPct, maxOpenPositions: 1 });
        } else {
          accountB = enterSignal({ account: accountB, signal, entryBar: bar, entryBarIndex: index, options, stopLossPct, takeProfitPct, maxOpenPositions: 1 });
        }
      }
    }

    accountA = markToMarket(accountA, bar.close);
    accountB = markToMarket(accountB, bar.close);
    const hedgeBook = computeHedgeBook(accountA, accountB);
    netExposureSnapshots.push(hedgeBook.grossExposure === 0 ? 0 : hedgeBook.netExposure / hedgeBook.grossExposure);
    equityCurve.push(accountA.equity + accountB.equity);
  }

  const lastBar = bars.at(-1);
  if (lastBar) {
    for (const accountKey of ["A", "B"] as const) {
      const account = accountKey === "A" ? accountA : accountB;
      for (const position of account.openPositions) {
        const trade = closePosition({
          position,
          exitBar: lastBar,
          exitBarIndex: bars.length - 1,
          accountId: account.id,
          reason: "end_of_sample_close",
          config: {
            takerFeeRate: options.takerFeeRate,
            rebateRate: options.rebateRate,
            slippagePct: options.slippagePct,
            fundingRate: options.fundingRate,
            barsPerFundingPeriod: 480
          }
        });
        if (accountKey === "A") accountA = applyTradeRecord({ ...accountA, openPositions: [] }, trade);
        else accountB = applyTradeRecord({ ...accountB, openPositions: [] }, trade);
      }
    }
  }

  const tradeJournal: TradeRecord[] = [...accountA.tradeHistory, ...accountB.tradeHistory].sort((a, b) => a.exitBar - b.exitBar);
  const stats = tradeStats(tradeJournal);
  const returns = returnsFromEquity(equityCurve);
  const drawdownCurve = equityToDrawdown(equityCurve);
  const maxDrawdown = Math.max(...drawdownCurve, 0);
  const initialEquity = options.initialBalance * 2;
  const finalEquity = accountA.equity + accountB.equity;
  const grossPnL = tradeJournal.reduce((sum, trade) => sum + trade.grossPnL, 0);
  const feePaid = tradeJournal.reduce((sum, trade) => sum + trade.feePaid, 0);
  const rebateReceived = tradeJournal.reduce((sum, trade) => sum + trade.rebateReceived, 0);
  const effectiveFee = tradeJournal.reduce((sum, trade) => sum + trade.effectiveFee, 0);
  const slippageCost = tradeJournal.reduce((sum, trade) => sum + trade.slippageCost, 0);
  const fundingCost = tradeJournal.reduce((sum, trade) => sum + trade.fundingCost, 0);
  const netPnL = finalEquity - initialEquity;
  const noRebatePnL = netPnL - rebateReceived;
  const rebateAudit = auditRebateDependency({
    grossPnL,
    withRebatePnL: netPnL,
    withoutRebatePnL: noRebatePnL,
    feePaid,
    rebateReceived,
    effectiveFee,
    slippageCost,
    fundingCost,
    netPnLAfterAllCosts: netPnL,
    tradeCount: tradeJournal.length,
    avgEdgePerTrade: stats.expectancy / Math.max(options.initialBalance * options.riskPerTradePct, 1),
    estimatedCostBuffer: options.takerFeeRate + options.slippagePct
  });
  const hedgeBook = computeHedgeBook(accountA, accountB);
  const feePnLShare = Math.abs(feePaid) / Math.max(Math.abs(netPnL), 1e-9);
  const reasons: string[] = [];
  let verdict: Verdict = "pass";

  if (tradeJournal.length < 50) {
    verdict = "sample_too_small";
    reasons.push("tradeCount below 50");
  }
  if (maxDrawdown > 0.2) {
    verdict = "reject";
    reasons.push("maxDrawdown above 20%");
  }
  if (stats.profitFactor < 1.2) {
    verdict = verdict === "pass" ? "weak" : verdict;
    reasons.push("profitFactor below 1.2");
  }
  if (netPnL <= 0) {
    verdict = "reject";
    reasons.push("net return after all costs is not positive");
  }
  if (rebateAudit.verdict !== "continue_validation") {
    verdict = rebateAudit.verdict === "reject_for_live" ? "reject_for_live" : "reject";
    reasons.push(...rebateAudit.reasons);
  }

  return {
    strategyId: options.strategyId,
    dataSource: options.dataSource ?? "real_ohlcv",
    params: reportParams(options),
    grossPnL,
    feePaid,
    rebateReceived,
    effectiveFee,
    slippageCost,
    fundingCost,
    withoutRebatePnL: noRebatePnL,
    netPnLAfterAllCosts: netPnL,
    grossReturn: grossPnL / initialEquity,
    netReturn: netPnL / initialEquity,
    netReturnAfterFee: (grossPnL - feePaid) / initialEquity,
    netReturnAfterRebate: (grossPnL - feePaid + rebateReceived) / initialEquity,
    netReturnAfterSlippage: (grossPnL - feePaid + rebateReceived - slippageCost) / initialEquity,
    netReturnAfterFunding: netPnL / initialEquity,
    maxDrawdown,
    winRate: stats.winRate,
    profitFactor: stats.profitFactor,
    expectancy: stats.expectancy,
    sharpe: sharpeFromReturns(returns),
    sortino: sortinoFromReturns(returns),
    tradeCount: tradeJournal.length,
    avgHoldBars: stats.avgHoldBars,
    avgWin: stats.avgWin,
    avgLoss: stats.avgLoss,
    maxConsecutiveLosses: stats.maxConsecutiveLosses,
    feePnLShare,
    rebateDependencyScore: rebateAudit.rebatePnLShare,
    hedgeEffectiveness: hedgeBook.hedgeEffectiveness,
    netExposureAvg: netExposureSnapshots.length === 0 ? 0 : netExposureSnapshots.reduce((sum, value) => sum + value, 0) / netExposureSnapshots.length,
    netExposureMax: Math.max(0, ...netExposureSnapshots),
    verdict,
    reasons,
    equityCurve,
    drawdownCurve,
    tradeJournal,
    hedgeBook,
    safety
  };
}

export function runBacktestFromOhlcv(bars: OHLCVBar[], partialOptions: Partial<BacktestOptions> = {}): PerformanceReport {
  return runBacktest(bars, { ...partialOptions, dataSource: "real_ohlcv" });
}
