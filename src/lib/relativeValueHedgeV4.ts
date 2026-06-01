import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import type { OHLCVBar } from "./types.ts";
import { createHedgeCycle, createHedgeLeg, type HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";
import { buildNoTradeOpportunityAudit, type NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import { evaluateNoTradeDecision, type NoTradeDecision, type NoTradeReason } from "./noTradePolicy.ts";

export interface RelativeValueSignalV4 {
  timestamp: number;
  timeframe: string;
  relativeStrength: number;
  spreadZScore: number;
  volatilityAdjustedSpread: number;
  rollingBeta: number;
  rollingCorrelation: number;
  trendQuality: number;
  btcVolatility: number;
  ethVolatility: number;
  failedBreakoutRisk: number;
  strongerSymbol: "BTCUSDT" | "ETHUSDT";
  weakerSymbol: "BTCUSDT" | "ETHUSDT";
}

export interface DynamicHedgeRatioDecisionV4 {
  targetHedgeRatio: number;
  targetNetExposurePct: number;
  sizeScale: number;
  verdict: "pass" | "small_size" | "observe_only" | "blocked";
  reasons: string[];
}

export interface HedgeCycleExitV5Decision {
  exitIndex: number;
  exitReason:
    | "spread_mean_reversion"
    | "spread_invalidated"
    | "combined_profit_lock"
    | "combined_loss_cut"
    | "hedge_ratio_deviation"
    | "time_stop";
  holdBars: number;
}

export interface RelativeValueReplayResultV4 {
  replayId: string;
  timeframe: "15m" | "5m";
  role: "primary_15m" | "diagnostic_5m";
  pair: "BTCUSDT/ETHUSDT";
  opportunities: number;
  hedgeCycles: HedgeCycle[];
  noTradeDecisions: NoTradeDecision[];
  signals: RelativeValueSignalV4[];
  hedgeRatioDecisions: DynamicHedgeRatioDecisionV4[];
  accountAEquity: number[];
  accountBEquity: number[];
  combinedEquity: number[];
  hedgeRatioSeries: number[];
  netExposureSeries: number[];
  mismatchEvents: Array<{ timestamp: number; severity: "low" | "medium" | "high"; reason: string }>;
  metrics: HedgeCycleMetrics;
  rebateAudit: DualAccountRebateAudit;
  churnRisk: ChurnRiskReport;
  noTradeAudit: NoTradeOpportunityAudit;
  verdict: "pass" | "warning" | "observe_only" | "diagnostic_only" | "research_only";
  warnings: string[];
}

export interface RelativeValueHedgeV4Report {
  generatedAt: string;
  strategyVersion: "btc_eth_relative_value_hedge_v4";
  primaryTimeframe: "15m";
  diagnosticTimeframe: "5m";
  results: RelativeValueReplayResultV4[];
  primarySummary: {
    cycleCount: number;
    expectancyNet: number;
    profitFactorNet: number | null;
    rebateDependency: DualAccountRebateAudit["dependencyLevel"];
    churnRisk: ChurnRiskReport["churnRiskLevel"];
    failedBreakoutCycleCount: number;
  };
  researchPassThresholds: {
    expectancyNetPositive: boolean;
    profitFactorNetAboveOne: boolean;
    failedBreakoutNotDominant: boolean;
    rebateDependencyNotHigh: boolean;
    churnNotExtreme: boolean;
  };
  verdict: "pass" | "warning" | "observe_only" | "research_only";
  nextRequiredActions: string[];
  noLiveExecution: true;
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = average(values);
  return Math.sqrt(average(values.map((value) => (value - avg) ** 2)));
}

function pctReturns(rows: OHLCVBar[], start: number, end: number): number[] {
  const values: number[] = [];
  for (let index = Math.max(1, start); index <= end; index += 1) {
    const previous = rows[index - 1];
    const current = rows[index];
    if (!previous || !current) continue;
    values.push((current.close - previous.close) / Math.max(1e-9, previous.close));
  }
  return values;
}

function covariance(left: number[], right: number[]): number {
  const length = Math.min(left.length, right.length);
  if (length < 2) return 0;
  const l = left.slice(-length);
  const r = right.slice(-length);
  const lm = average(l);
  const rm = average(r);
  return average(l.map((value, index) => (value - lm) * (r[index]! - rm)));
}

function correlation(left: number[], right: number[]): number {
  const cov = covariance(left, right);
  const denom = stdev(left) * stdev(right);
  return denom === 0 ? 0 : cov / denom;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function loadRows(dataset: DualAccountReplayDataset): OHLCVBar[] {
  const meta = JSON.parse(readFileSync(dataset.metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceLabel?: string };
  return importOfflineMarketData(readFileSync(dataset.csvPath, "utf8"), { filename: dataset.csvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel }).rows;
}

function alignRows(btc: OHLCVBar[], eth: OHLCVBar[]): Array<{ btc: OHLCVBar; eth: OHLCVBar }> {
  const ethByTimestamp = new Map(eth.map((row) => [row.timestamp, row]));
  return btc.flatMap((btcRow) => {
    const ethRow = ethByTimestamp.get(btcRow.timestamp);
    return ethRow ? [{ btc: btcRow, eth: ethRow }] : [];
  });
}

export function computeRelativeValueSignalV4(input: { btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; index: number; timeframe: "15m" | "5m" }): RelativeValueSignalV4 {
  const lookback = input.timeframe === "15m" ? 64 : 192;
  const start = Math.max(0, input.index - lookback);
  const btcWindow = input.btcRows.slice(start, input.index + 1);
  const ethWindow = input.ethRows.slice(start, input.index + 1);
  const btcReturn = (input.btcRows[input.index]!.close - input.btcRows[start]!.close) / Math.max(1e-9, input.btcRows[start]!.close);
  const ethReturn = (input.ethRows[input.index]!.close - input.ethRows[start]!.close) / Math.max(1e-9, input.ethRows[start]!.close);
  const btcReturns = pctReturns(input.btcRows, start, input.index);
  const ethReturns = pctReturns(input.ethRows, start, input.index);
  const beta = covariance(ethReturns, btcReturns) / Math.max(1e-9, stdev(btcReturns) ** 2);
  const corr = correlation(btcReturns, ethReturns);
  const spreadSeries = btcWindow.map((row, idx) => {
    const ethRow = ethWindow[idx]!;
    const b = (row.close - btcWindow[0]!.close) / Math.max(1e-9, btcWindow[0]!.close);
    const e = (ethRow.close - ethWindow[0]!.close) / Math.max(1e-9, ethWindow[0]!.close);
    return b - e;
  });
  const spread = btcReturn - ethReturn;
  const spreadSd = Math.max(1e-9, stdev(spreadSeries));
  const spreadZScore = (spread - average(spreadSeries)) / spreadSd;
  const btcVolatility = stdev(btcReturns);
  const ethVolatility = stdev(ethReturns);
  const currentBtc = input.btcRows[input.index]!;
  const currentEth = input.ethRows[input.index]!;
  const btcRange = Math.max(1e-9, currentBtc.high - currentBtc.low);
  const ethRange = Math.max(1e-9, currentEth.high - currentEth.low);
  const btcWick = (currentBtc.high - Math.max(currentBtc.open, currentBtc.close)) / btcRange;
  const ethWick = (currentEth.high - Math.max(currentEth.open, currentEth.close)) / ethRange;
  const failedBreakoutRisk = clamp(Math.max(btcWick, ethWick) * 70 + (Math.abs(spreadZScore) > 2.8 ? 18 : 0) + (corr < 0.25 ? 12 : 0), 0, 100);
  const strongerSymbol = btcReturn >= ethReturn ? "BTCUSDT" : "ETHUSDT";
  return {
    timestamp: currentBtc.timestamp,
    timeframe: input.timeframe,
    relativeStrength: btcReturn - ethReturn,
    spreadZScore,
    volatilityAdjustedSpread: spread / Math.max(1e-9, btcVolatility + ethVolatility),
    rollingBeta: clamp(beta, 0.2, 2.2),
    rollingCorrelation: clamp(corr, -1, 1),
    trendQuality: clamp(Math.abs(spreadZScore) * 22 + Math.abs(btcReturn - ethReturn) * 900 + Math.max(0, corr) * 20, 0, 100),
    btcVolatility,
    ethVolatility,
    failedBreakoutRisk,
    strongerSymbol,
    weakerSymbol: strongerSymbol === "BTCUSDT" ? "ETHUSDT" : "BTCUSDT"
  };
}

export function decideDynamicHedgeRatioV4(signal: RelativeValueSignalV4): DynamicHedgeRatioDecisionV4 {
  const volatilityRatio = signal.strongerSymbol === "BTCUSDT"
    ? signal.btcVolatility / Math.max(1e-9, signal.ethVolatility)
    : signal.ethVolatility / Math.max(1e-9, signal.btcVolatility);
  const betaAdjustment = signal.strongerSymbol === "BTCUSDT" ? signal.rollingBeta : 1 / Math.max(0.2, signal.rollingBeta);
  const rawRatio = 0.62 * betaAdjustment / Math.max(0.65, volatilityRatio);
  const targetHedgeRatio = clamp(rawRatio, 0.35, 0.9);
  const targetNetExposurePct = Math.abs(1 - targetHedgeRatio) / (1 + targetHedgeRatio);
  const reasons = [
    ...(signal.rollingCorrelation < 0.25 ? ["correlation_too_low"] : []),
    ...(targetNetExposurePct > 0.33 ? ["net_exposure_high"] : []),
    ...(signal.failedBreakoutRisk >= 60 ? ["failed_breakout_risk_high"] : [])
  ];
  const verdict: DynamicHedgeRatioDecisionV4["verdict"] = signal.failedBreakoutRisk >= 70 || targetNetExposurePct > 0.4 ? "blocked"
    : reasons.length > 0 ? "small_size"
      : "pass";
  return { targetHedgeRatio, targetNetExposurePct, sizeScale: verdict === "pass" ? 1 : verdict === "small_size" ? 0.45 : 0, verdict, reasons };
}

function noTrade(signal: RelativeValueSignalV4, reason: NoTradeReason, hardBlock = false): NoTradeDecision {
  return evaluateNoTradeDecision({
    timestamp: signal.timestamp,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: signal.timeframe,
    reason,
    confidence: hardBlock ? 0.92 : 0.76,
    avoidedRiskEstimate: hardBlock ? 8 : 3,
    missedOpportunityEstimate: signal.trendQuality > 78 && !hardBlock ? 1 : 0,
    hardBlock
  });
}

function chooseExitV5(input: { btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; entryIndex: number; signal: RelativeValueSignalV4; maxHoldBars: number }): HedgeCycleExitV5Decision {
  const entrySpread = input.signal.relativeStrength;
  const maxIndex = Math.min(input.btcRows.length - 1, input.entryIndex + input.maxHoldBars);
  for (let index = input.entryIndex + 1; index <= maxIndex; index += 1) {
    const btcMove = (input.btcRows[index]!.close - input.btcRows[input.entryIndex]!.close) / Math.max(1e-9, input.btcRows[input.entryIndex]!.close);
    const ethMove = (input.ethRows[index]!.close - input.ethRows[input.entryIndex]!.close) / Math.max(1e-9, input.ethRows[input.entryIndex]!.close);
    const spreadMove = btcMove - ethMove;
    const spreadCompression = Math.abs(spreadMove) < Math.abs(entrySpread) * 0.35;
    const spreadInvalidated = Math.sign(spreadMove || entrySpread) !== Math.sign(entrySpread) && Math.abs(spreadMove) > 0.0015;
    if (spreadCompression && index - input.entryIndex >= 3) return { exitIndex: index, exitReason: "spread_mean_reversion", holdBars: index - input.entryIndex };
    if (spreadInvalidated) return { exitIndex: index, exitReason: "spread_invalidated", holdBars: index - input.entryIndex };
    if (Math.abs(spreadMove) > Math.abs(entrySpread) * 1.8 && Math.abs(spreadMove) > 0.006) return { exitIndex: index, exitReason: "combined_profit_lock", holdBars: index - input.entryIndex };
    if (Math.abs(spreadMove) < 0.0003 && index - input.entryIndex > input.maxHoldBars / 2) return { exitIndex: index, exitReason: "time_stop", holdBars: index - input.entryIndex };
  }
  return { exitIndex: maxIndex, exitReason: "time_stop", holdBars: maxIndex - input.entryIndex };
}

function buildCycle(input: { signal: RelativeValueSignalV4; hedge: DynamicHedgeRatioDecisionV4; btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; index: number; timeframe: "15m" | "5m"; cycleNumber: number }): HedgeCycle {
  const entryBtc = input.btcRows[input.index]!;
  const entryEth = input.ethRows[input.index]!;
  const exit = chooseExitV5({ btcRows: input.btcRows, ethRows: input.ethRows, entryIndex: input.index, signal: input.signal, maxHoldBars: input.timeframe === "15m" ? 16 : 48 });
  const exitBtc = input.btcRows[exit.exitIndex]!;
  const exitEth = input.ethRows[exit.exitIndex]!;
  const baseNotional = (input.timeframe === "15m" ? 100 : 40) * input.hedge.sizeScale;
  const longSymbol = input.signal.strongerSymbol;
  const shortSymbol = input.signal.weakerSymbol;
  const longEntry = longSymbol === "BTCUSDT" ? entryBtc.close : entryEth.close;
  const shortEntry = shortSymbol === "BTCUSDT" ? entryBtc.close : entryEth.close;
  const longExit = longSymbol === "BTCUSDT" ? exitBtc.close : exitEth.close;
  const shortExit = shortSymbol === "BTCUSDT" ? exitBtc.close : exitEth.close;
  const longQuantity = baseNotional / Math.max(1e-9, longEntry);
  const shortNotional = baseNotional * input.hedge.targetHedgeRatio;
  const shortQuantity = shortNotional / Math.max(1e-9, shortEntry);
  const feeRateRoundTrip = 0.002;
  const slippageRateRoundTrip = 0.00035;
  const longFee = baseNotional * feeRateRoundTrip;
  const shortFee = shortNotional * feeRateRoundTrip;
  const longLeg = createHedgeLeg({
    legId: `${input.timeframe}_rv4_long_${input.cycleNumber}_${longSymbol}`,
    accountId: "virtual_account_a",
    side: "long",
    entryTime: entryBtc.timestamp,
    exitTime: exitBtc.timestamp,
    entryPrice: longEntry,
    exitPrice: longExit,
    quantity: longQuantity,
    feePaid: longFee,
    rebateReceived: longFee * 0.6,
    slippageCost: baseNotional * slippageRateRoundTrip,
    fundingCost: 0,
    status: "closed",
    exitReason: exit.exitReason
  });
  const shortLeg = createHedgeLeg({
    legId: `${input.timeframe}_rv4_short_${input.cycleNumber}_${shortSymbol}`,
    accountId: "virtual_account_b",
    side: "short",
    entryTime: entryBtc.timestamp,
    exitTime: exitBtc.timestamp,
    entryPrice: shortEntry,
    exitPrice: shortExit,
    quantity: shortQuantity,
    feePaid: shortFee,
    rebateReceived: shortFee * 0.6,
    slippageCost: shortNotional * slippageRateRoundTrip,
    fundingCost: 0,
    status: "closed",
    exitReason: exit.exitReason
  });
  const mismatchCost = input.signal.rollingCorrelation < 0.35 ? (baseNotional + shortNotional) * 0.0003 : 0;
  return createHedgeCycle({
    cycleId: `relative_value_v4_${input.timeframe}_${input.cycleNumber}_${input.signal.timestamp}`,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: input.timeframe,
    openTime: entryBtc.timestamp,
    closeTime: exitBtc.timestamp,
    strategyVersionId: "btc_eth_relative_value_hedge_v4",
    hedgeIntentId: `rv4_intent_${input.timeframe}_${input.cycleNumber}`,
    longLeg,
    shortLeg,
    executionMismatchCost: mismatchCost
  });
}

function runPairReplay(input: { btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; timeframe: "15m" | "5m" }): RelativeValueReplayResultV4 {
  const aligned = alignRows(input.btcRows, input.ethRows);
  const btcRows = aligned.map((row) => row.btc);
  const ethRows = aligned.map((row) => row.eth);
  const role = input.timeframe === "15m" ? "primary_15m" : "diagnostic_5m";
  const stepBars = input.timeframe === "15m" ? 8 : 36;
  const minLookback = input.timeframe === "15m" ? 96 : 288;
  const maxBars = Math.min(btcRows.length - (input.timeframe === "15m" ? 20 : 52), input.timeframe === "15m" ? 2200 : 3000);
  const hedgeCycles: HedgeCycle[] = [];
  const noTradeDecisions: NoTradeDecision[] = [];
  const signals: RelativeValueSignalV4[] = [];
  const hedgeRatioDecisions: DynamicHedgeRatioDecisionV4[] = [];
  const accountAEquity = [100000];
  const accountBEquity = [100000];
  const combinedEquity = [200000];
  const mismatchEvents: RelativeValueReplayResultV4["mismatchEvents"] = [];
  let lastCycleIndex = -9999;
  for (let index = minLookback; index < maxBars; index += stepBars) {
    const signal = computeRelativeValueSignalV4({ btcRows, ethRows, index, timeframe: input.timeframe });
    signals.push(signal);
    if (role === "diagnostic_5m") {
      noTradeDecisions.push(noTrade(signal, "regime_not_supported"));
      continue;
    }
    if (signal.failedBreakoutRisk >= 62) {
      noTradeDecisions.push(noTrade(signal, "failed_breakout_risk", true));
      continue;
    }
    if (signal.trendQuality < 58 || Math.abs(signal.spreadZScore) < 1.05) {
      noTradeDecisions.push(noTrade(signal, "insufficient_edge"));
      continue;
    }
    if (signal.rollingCorrelation < 0.22) {
      noTradeDecisions.push(noTrade(signal, "mismatch_risk_high", true));
      mismatchEvents.push({ timestamp: signal.timestamp, severity: "medium", reason: "rolling_correlation_low" });
      continue;
    }
    const hedge = decideDynamicHedgeRatioV4(signal);
    hedgeRatioDecisions.push(hedge);
    if (hedge.verdict === "blocked" || hedge.verdict === "observe_only") {
      noTradeDecisions.push(noTrade(signal, hedge.reasons.includes("failed_breakout_risk_high") ? "failed_breakout_risk" : "mismatch_risk_high", hedge.verdict === "blocked"));
      continue;
    }
    const expectedMovePct = Math.abs(signal.relativeStrength) * (1 - hedge.targetHedgeRatio);
    const noRebateCostPct = 0.00235 * (1 + hedge.targetHedgeRatio);
    if (expectedMovePct < noRebateCostPct * 1.35) {
      noTradeDecisions.push(noTrade(signal, "no_rebate_survival_failed", expectedMovePct < noRebateCostPct));
      continue;
    }
    if (index - lastCycleIndex < 24) {
      noTradeDecisions.push(noTrade(signal, "cost_buffer_not_met"));
      continue;
    }
    const cycle = buildCycle({ signal, hedge, btcRows, ethRows, index, timeframe: input.timeframe, cycleNumber: hedgeCycles.length + 1 });
    hedgeCycles.push(cycle);
    lastCycleIndex = index;
    accountAEquity.push(accountAEquity.at(-1)! + (cycle.longLeg?.netPnl ?? 0));
    accountBEquity.push(accountBEquity.at(-1)! + (cycle.shortLeg?.netPnl ?? 0));
    combinedEquity.push(accountAEquity.at(-1)! + accountBEquity.at(-1)!);
  }
  const metrics = computeHedgeCycleMetrics(hedgeCycles);
  const rebateAudit = auditDualAccountRebateDependency(hedgeCycles);
  const churnRisk = evaluateChurnRisk({
    cycleCount: hedgeCycles.length,
    grossTurnover: hedgeCycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: hedgeCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: hedgeCycles.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: hedgeCycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: hedgeCycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const noTradeAudit = buildNoTradeOpportunityAudit({ decisions: noTradeDecisions, selectedCount: hedgeCycles.length, qualityImproved: metrics.hedgeCycleExpectancyNet > 0 && (metrics.hedgeCycleProfitFactorNet ?? 0) >= 1, minSelected: 4 });
  const warnings = [
    "relative_value_v4_is_offline_research_only",
    ...(role === "diagnostic_5m" ? ["five_minute_diagnostic_only"] : []),
    ...(hedgeCycles.length < 4 && role === "primary_15m" ? ["primary_cycle_count_low"] : []),
    ...(rebateAudit.dependencyLevel === "high" || rebateAudit.dependencyLevel === "extreme" ? ["rebate_dependency_high"] : []),
    ...(churnRisk.verdict === "reject" ? ["churn_risk_reject"] : [])
  ];
  const verdict: RelativeValueReplayResultV4["verdict"] = role === "diagnostic_5m" ? "diagnostic_only"
    : hedgeCycles.length === 0 ? "observe_only"
      : metrics.hedgeCycleExpectancyNet > 0 && (metrics.hedgeCycleProfitFactorNet ?? 0) > 1 && rebateAudit.verdict === "pass" && churnRisk.verdict !== "reject" ? "pass"
        : "research_only";
  return {
    replayId: `relative_value_v4_${input.timeframe}_${Date.now()}`,
    timeframe: input.timeframe,
    role,
    pair: "BTCUSDT/ETHUSDT",
    opportunities: signals.length,
    hedgeCycles,
    noTradeDecisions,
    signals,
    hedgeRatioDecisions,
    accountAEquity,
    accountBEquity,
    combinedEquity,
    hedgeRatioSeries: hedgeCycles.map((cycle) => cycle.hedgeRatio),
    netExposureSeries: hedgeCycles.map((cycle) => cycle.netExposurePct),
    mismatchEvents,
    metrics,
    rebateAudit,
    churnRisk,
    noTradeAudit,
    verdict,
    warnings
  };
}

function readDatasetRows(inputDir: string, symbol: "BTCUSDT" | "ETHUSDT", timeframe: "15m" | "5m"): OHLCVBar[] | null {
  const discovery = discoverDualAccountReplayDatasets(inputDir);
  const dataset = discovery.readyDatasets.find((item) => item.symbol === symbol && item.timeframe === timeframe);
  return dataset ? loadRows(dataset) : null;
}

export function runRelativeValueHedgeV4(input: { inputDir?: string; outputRoot?: string } = {}): RelativeValueHedgeV4Report {
  const inputDir = input.inputDir ?? "k线数据分析/normalized/user_offline";
  const outputRoot = input.outputRoot ?? "k线数据分析/dual_account_replays_v4";
  const results: RelativeValueReplayResultV4[] = [];
  for (const timeframe of ["15m", "5m"] as const) {
    const btcRows = readDatasetRows(inputDir, "BTCUSDT", timeframe);
    const ethRows = readDatasetRows(inputDir, "ETHUSDT", timeframe);
    if (!btcRows || !ethRows) continue;
    results.push(runPairReplay({ btcRows, ethRows, timeframe }));
  }
  const primary = results.find((result) => result.role === "primary_15m");
  const primaryCycles = primary?.hedgeCycles ?? [];
  const metrics = computeHedgeCycleMetrics(primaryCycles);
  const rebateAudit = auditDualAccountRebateDependency(primaryCycles);
  const churnRisk = primary?.churnRisk ?? evaluateChurnRisk({ cycleCount: 0, grossTurnover: 0, netPnl: 0, feeTotal: 0, rebateTotal: 0, grossEdge: 0 });
  const failedBreakoutCycleCount = primaryCycles.filter((cycle) => `${cycle.longLeg?.exitReason ?? ""}${cycle.shortLeg?.exitReason ?? ""}`.includes("failed_breakout")).length;
  const thresholds = {
    expectancyNetPositive: metrics.hedgeCycleExpectancyNet > 0,
    profitFactorNetAboveOne: (metrics.hedgeCycleProfitFactorNet ?? 0) > 1,
    failedBreakoutNotDominant: failedBreakoutCycleCount === 0,
    rebateDependencyNotHigh: !["high", "extreme"].includes(rebateAudit.dependencyLevel),
    churnNotExtreme: churnRisk.churnRiskLevel !== "extreme"
  };
  const allThresholdsPass = Object.values(thresholds).every(Boolean) && primaryCycles.length >= 4;
  const verdict: RelativeValueHedgeV4Report["verdict"] = allThresholdsPass ? "pass" : primaryCycles.length === 0 ? "observe_only" : "research_only";
  const report: RelativeValueHedgeV4Report = {
    generatedAt: new Date().toISOString(),
    strategyVersion: "btc_eth_relative_value_hedge_v4",
    primaryTimeframe: "15m",
    diagnosticTimeframe: "5m",
    results,
    primarySummary: {
      cycleCount: primaryCycles.length,
      expectancyNet: metrics.hedgeCycleExpectancyNet,
      profitFactorNet: metrics.hedgeCycleProfitFactorNet,
      rebateDependency: rebateAudit.dependencyLevel,
      churnRisk: churnRisk.churnRiskLevel,
      failedBreakoutCycleCount
    },
    researchPassThresholds: thresholds,
    verdict,
    nextRequiredActions: [
      ...(primaryCycles.length < 4 ? ["collect_more_15m_opportunities_or_relax_only_non_core_thresholds"] : []),
      ...(!thresholds.expectancyNetPositive ? ["improve_relative_value_edge_before_any_testnet_step"] : []),
      ...(!thresholds.profitFactorNetAboveOne ? ["repair_profit_factor_net_above_one"] : []),
      ...(!thresholds.rebateDependencyNotHigh ? ["reduce_rebate_dependency_before_promotion"] : []),
      ...(!thresholds.churnNotExtreme ? ["reduce_turnover_and_churn"] : []),
      "keep_live_and_testnet_forbidden_until_research_pass_and_human_review_pass"
    ],
    noLiveExecution: true
  };
  mkdirSync(outputRoot, { recursive: true });
  writeFileSync(join(outputRoot, "relative_value_v4_replay.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(outputRoot, "hedge_cycle_journal.json"), `${JSON.stringify(results.flatMap((result) => result.hedgeCycles), null, 2)}\n`);
  writeFileSync(join(outputRoot, "combined_equity.json"), `${JSON.stringify(results.map((result) => ({ timeframe: result.timeframe, combinedEquity: result.combinedEquity })), null, 2)}\n`);
  writeFileSync(join(outputRoot, "exposure_series.json"), `${JSON.stringify(results.map((result) => ({ timeframe: result.timeframe, hedgeRatioSeries: result.hedgeRatioSeries, netExposureSeries: result.netExposureSeries })), null, 2)}\n`);
  writeFileSync(join(outputRoot, "mismatch_events.json"), `${JSON.stringify(results.flatMap((result) => result.mismatchEvents), null, 2)}\n`);
  writeFileSync(join(outputRoot, "no_trade_audit.json"), `${JSON.stringify(results.map((result) => ({ timeframe: result.timeframe, audit: result.noTradeAudit })), null, 2)}\n`);
  mkdirSync("k线数据分析/indexes", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase25_relative_value_hedge_v4_report.json", `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function generateRelativeValueHedgeV4Dossier(report: RelativeValueHedgeV4Report): string {
  return `# Phase 25 BTC/ETH 15m Relative Value Hedge v4

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This phase implements a low-frequency BTC/ETH relative-value HedgeCycle research strategy. BTCUSDT/ETHUSDT 15m is primary. 5m is diagnostic only.

## Strategy Logic
The strategy uses BTC vs ETH relative strength, volatility-adjusted spread, rolling beta, rolling correlation, dynamic hedge ratio, strict no-rebate survival, hard failed-breakout no-trade, anti-churn cooldown, and HedgeCycle-level exit v5.

## Fee Rebate Treatment
60% fee rebate is modeled only as a cost reduction. It is not alpha. No-rebate survival is checked before a HedgeCycle can be considered healthy.

## Primary Results
Cycle count: ${report.primarySummary.cycleCount}.
Expectancy net: ${report.primarySummary.expectancyNet}.
Profit factor net: ${report.primarySummary.profitFactorNet ?? "null"}.
Rebate dependency: ${report.primarySummary.rebateDependency}.
Churn risk: ${report.primarySummary.churnRisk}.
Failed-breakout cycle count: ${report.primarySummary.failedBreakoutCycleCount}.

## Research Pass Thresholds
Expectancy positive: ${String(report.researchPassThresholds.expectancyNetPositive)}.
Profit factor above one: ${String(report.researchPassThresholds.profitFactorNetAboveOne)}.
Failed breakout not dominant: ${String(report.researchPassThresholds.failedBreakoutNotDominant)}.
Rebate dependency not high: ${String(report.researchPassThresholds.rebateDependencyNotHigh)}.
Churn not extreme: ${String(report.researchPassThresholds.churnNotExtreme)}.

## Verdict
${report.verdict}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize API connection, account access, credential storage, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writeRelativeValueHedgeV4Dossier(report: RelativeValueHedgeV4Report, markdownPath = "k线数据分析/dossiers/phase25_relative_value_hedge_v4_dossier.md", jsonPath = "k线数据分析/dossiers/phase25_relative_value_hedge_v4_dossier.json"): void {
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, generateRelativeValueHedgeV4Dossier(report));
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
}

export function writeFullDeliveryRoadmap(outputPath = "k线数据分析/indexes/hermes_full_delivery_roadmap.json"): void {
  const roadmap = {
    generatedAt: new Date().toISOString(),
    currentAllowedStage: "research_only",
    phases: [
      { phase: "strategy_repair", status: "in_progress", currentStep: "BTC_ETH_15m_relative_value_hedge_v4" },
      { phase: "data_expansion", status: "blocked_until_public_download_or_existing_files", rule: "all_files_inside_k线数据分析" },
      { phase: "paper_replay_stability", status: "blocked_until_research_pass" },
      { phase: "human_review", status: "needs_more_data_or_manual_review" },
      { phase: "local_build_closure", status: "blocked_until_npm_available" },
      { phase: "testnet_safety_dry_run", status: "design_only_no_connection" },
      { phase: "testnet_sandbox", status: "forbidden_current_phase" },
      { phase: "live_readiness_audit", status: "design_only_live_forbidden" },
      { phase: "minimum_capital_live_pilot", status: "forbidden_current_phase" }
    ],
    hardSafetyBoundary: {
      canCallExchangeNow: false,
      canSubmitOrderNow: false,
      canUseRealApiKeyNow: false,
      canAutoTradeNow: false,
      noRealOrders: true,
      noExchangeCalls: true,
      researchOnlyDefault: true
    }
  };
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(roadmap, null, 2)}\n`);
}
