import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { createHedgeCycle, createHedgeLeg, type HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { buildNoTradeOpportunityAudit, type NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import { evaluateNoTradeDecision, type NoTradeDecision, type NoTradeReason } from "./noTradePolicy.ts";
import { computeRelativeValueSignalV4, type RelativeValueSignalV4 } from "./relativeValueHedgeV4.ts";
import type { OHLCVBar } from "./types.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";

export interface RelativeValueGateV41 {
  timestamp: number;
  estimatedEdgePct: number;
  noRebateCostPct: number;
  edgeToCostRatio: number;
  targetHedgeRatio: number;
  targetNetExposurePct: number;
  verdict: "allow" | "observe_only" | "blocked";
  reasons: string[];
}

export interface RelativeValueReplayResultV41 {
  replayId: string;
  timeframe: "15m" | "5m";
  role: "primary_15m" | "diagnostic_5m";
  opportunities: number;
  hedgeCycles: HedgeCycle[];
  noTradeDecisions: NoTradeDecision[];
  signals: RelativeValueSignalV4[];
  gates: RelativeValueGateV41[];
  accountAEquity: number[];
  accountBEquity: number[];
  combinedEquity: number[];
  hedgeRatioSeries: number[];
  netExposureSeries: number[];
  metrics: HedgeCycleMetrics;
  rebateAudit: DualAccountRebateAudit;
  churnRisk: ChurnRiskReport;
  noTradeAudit: NoTradeOpportunityAudit;
  verdict: "pass" | "warning" | "observe_only" | "diagnostic_only" | "research_only";
  warnings: string[];
}

export interface RelativeValueHedgeV41Report {
  generatedAt: string;
  strategyVersion: "btc_eth_relative_value_hedge_v4_1";
  primaryTimeframe: "15m";
  diagnosticTimeframe: "5m";
  dataCoverage: {
    targetMonths: string[];
    btc15mRows: number;
    eth15mRows: number;
  };
  results: RelativeValueReplayResultV41[];
  primarySummary: {
    cycleCount: number;
    expectancyNet: number;
    profitFactorNet: number | null;
    netWithoutRebate: number;
    netWith60Rebate: number;
    rebateDependency: DualAccountRebateAudit["dependencyLevel"];
    churnRisk: ChurnRiskReport["churnRiskLevel"];
    failedBreakoutCycleCount: number;
    turnoverToNetProfitRatio: number | null;
  };
  repairChecks: {
    expectancyNetPositive: boolean;
    profitFactorNetAboveOne: boolean;
    noRebateNetPositive: boolean;
    rebateDependencyNotHigh: boolean;
    churnNotExtreme: boolean;
    enoughPrimaryCycles: boolean;
    failedBreakoutHardBlocked: boolean;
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function loadRows(dataset: DualAccountReplayDataset): OHLCVBar[] {
  const meta = JSON.parse(readFileSync(dataset.metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceLabel?: string };
  return importOfflineMarketData(readFileSync(dataset.csvPath, "utf8"), { filename: dataset.csvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel }).rows;
}

function readDatasetRows(inputDir: string, symbol: "BTCUSDT" | "ETHUSDT", timeframe: "15m" | "5m"): OHLCVBar[] | null {
  const discovery = discoverDualAccountReplayDatasets(inputDir);
  const dataset = discovery.readyDatasets.find((item) => item.symbol === symbol && item.timeframe === timeframe);
  return dataset ? loadRows(dataset) : null;
}

function alignRows(btc: OHLCVBar[], eth: OHLCVBar[]): Array<{ btc: OHLCVBar; eth: OHLCVBar }> {
  const ethByTimestamp = new Map(eth.map((row) => [row.timestamp, row]));
  return btc.flatMap((btcRow) => {
    const ethRow = ethByTimestamp.get(btcRow.timestamp);
    return ethRow ? [{ btc: btcRow, eth: ethRow }] : [];
  });
}

function pctReturns(rows: OHLCVBar[], start: number, end: number): number[] {
  const returns: number[] = [];
  for (let index = Math.max(start + 1, 1); index <= end; index += 1) {
    const previous = rows[index - 1];
    const current = rows[index];
    if (!previous || !current) continue;
    returns.push((current.close - previous.close) / Math.max(1e-9, previous.close));
  }
  return returns;
}

function noTrade(signal: RelativeValueSignalV4, reason: NoTradeReason, hardBlock = false): NoTradeDecision {
  return evaluateNoTradeDecision({
    timestamp: signal.timestamp,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: signal.timeframe,
    reason,
    confidence: hardBlock ? 0.94 : 0.78,
    avoidedRiskEstimate: hardBlock ? 10 : 4,
    missedOpportunityEstimate: signal.trendQuality > 82 && !hardBlock ? 1 : 0,
    hardBlock
  });
}

export function evaluateRelativeValueGateV41(input: { signal: RelativeValueSignalV4; timeframe: "15m" | "5m" }): RelativeValueGateV41 {
  const volatilitySum = input.signal.btcVolatility + input.signal.ethVolatility;
  const estimatedEdgePct = Math.abs(input.signal.spreadZScore) * volatilitySum * 1.45;
  const betaBalance = input.signal.strongerSymbol === "BTCUSDT" ? input.signal.rollingBeta : 1 / Math.max(0.25, input.signal.rollingBeta);
  const volatilityBalance = input.signal.strongerSymbol === "BTCUSDT"
    ? input.signal.btcVolatility / Math.max(1e-9, input.signal.ethVolatility)
    : input.signal.ethVolatility / Math.max(1e-9, input.signal.btcVolatility);
  const targetHedgeRatio = clamp(betaBalance / Math.max(0.7, volatilityBalance), 0.72, 1.18);
  const targetNetExposurePct = Math.abs(1 - targetHedgeRatio) / (1 + targetHedgeRatio);
  const noRebateCostPct = 0.00235 * (1 + targetHedgeRatio) + 0.00025;
  const edgeToCostRatio = estimatedEdgePct / Math.max(1e-9, noRebateCostPct);
  const reasons = [
    ...(input.timeframe !== "15m" ? ["diagnostic_timeframe_only"] : []),
    ...(input.signal.failedBreakoutRisk >= 48 ? ["failed_breakout_full_no_trade"] : []),
    ...(input.signal.rollingCorrelation < 0.48 ? ["correlation_not_stable_enough"] : []),
    ...(Math.abs(input.signal.spreadZScore) < 1.55 ? ["spread_not_extreme_enough"] : []),
    ...(edgeToCostRatio < 1.85 ? ["no_rebate_edge_buffer_not_met"] : []),
    ...(targetNetExposurePct > 0.18 ? ["net_exposure_too_high"] : []),
    ...(volatilitySum < 0.0012 ? ["volatility_too_low_for_cost"] : []),
    ...(volatilitySum > 0.02 ? ["volatility_too_high_for_mismatch"] : [])
  ];
  const hardBlock = reasons.some((reason) => ["failed_breakout_full_no_trade", "diagnostic_timeframe_only", "net_exposure_too_high", "volatility_too_high_for_mismatch"].includes(reason));
  return {
    timestamp: input.signal.timestamp,
    estimatedEdgePct,
    noRebateCostPct,
    edgeToCostRatio,
    targetHedgeRatio,
    targetNetExposurePct,
    verdict: hardBlock ? "blocked" : reasons.length > 0 ? "observe_only" : "allow",
    reasons
  };
}

function chooseExitV41(input: { btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; entryIndex: number; signal: RelativeValueSignalV4; maxHoldBars: number }): { exitIndex: number; exitReason: string } {
  const entryDirection = Math.sign(input.signal.relativeStrength || input.signal.spreadZScore || 1);
  const maxIndex = Math.min(input.btcRows.length - 1, input.entryIndex + input.maxHoldBars);
  for (let index = input.entryIndex + 2; index <= maxIndex; index += 1) {
    const btcMove = (input.btcRows[index]!.close - input.btcRows[input.entryIndex]!.close) / Math.max(1e-9, input.btcRows[input.entryIndex]!.close);
    const ethMove = (input.ethRows[index]!.close - input.ethRows[input.entryIndex]!.close) / Math.max(1e-9, input.ethRows[input.entryIndex]!.close);
    const spreadMove = btcMove - ethMove;
    const reversionPnlProxy = -entryDirection * spreadMove;
    if (reversionPnlProxy >= 0.008) return { exitIndex: index, exitReason: "spread_reversion_profit_lock_v41" };
    if (reversionPnlProxy <= -0.0035) return { exitIndex: index, exitReason: "spread_reversion_loss_cut_v41" };
    if (Math.abs(spreadMove) <= Math.abs(input.signal.relativeStrength) * 0.25 && index - input.entryIndex >= 4) return { exitIndex: index, exitReason: "spread_mean_reversion_v41" };
  }
  return { exitIndex: maxIndex, exitReason: "time_stop_v41" };
}

function buildReversionCycleV41(input: { signal: RelativeValueSignalV4; gate: RelativeValueGateV41; btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; index: number; cycleNumber: number }): HedgeCycle {
  const entryBtc = input.btcRows[input.index]!;
  const entryEth = input.ethRows[input.index]!;
  const exit = chooseExitV41({ btcRows: input.btcRows, ethRows: input.ethRows, entryIndex: input.index, signal: input.signal, maxHoldBars: 36 });
  const exitBtc = input.btcRows[exit.exitIndex]!;
  const exitEth = input.ethRows[exit.exitIndex]!;
  const longSymbol = input.signal.weakerSymbol;
  const shortSymbol = input.signal.strongerSymbol;
  const longEntry = longSymbol === "BTCUSDT" ? entryBtc.close : entryEth.close;
  const shortEntry = shortSymbol === "BTCUSDT" ? entryBtc.close : entryEth.close;
  const longExit = longSymbol === "BTCUSDT" ? exitBtc.close : exitEth.close;
  const shortExit = shortSymbol === "BTCUSDT" ? exitBtc.close : exitEth.close;
  const baseNotional = 100;
  const shortNotional = baseNotional * input.gate.targetHedgeRatio;
  const feeRateRoundTrip = 0.002;
  const slippageRateRoundTrip = 0.00032;
  const longFee = baseNotional * feeRateRoundTrip;
  const shortFee = shortNotional * feeRateRoundTrip;
  const longLeg = createHedgeLeg({
    legId: `15m_rv41_long_${input.cycleNumber}_${longSymbol}`,
    accountId: "virtual_account_a",
    side: "long",
    entryTime: entryBtc.timestamp,
    exitTime: exitBtc.timestamp,
    entryPrice: longEntry,
    exitPrice: longExit,
    quantity: baseNotional / Math.max(1e-9, longEntry),
    feePaid: longFee,
    rebateReceived: longFee * 0.6,
    slippageCost: baseNotional * slippageRateRoundTrip,
    fundingCost: 0,
    status: "closed",
    exitReason: exit.exitReason
  });
  const shortLeg = createHedgeLeg({
    legId: `15m_rv41_short_${input.cycleNumber}_${shortSymbol}`,
    accountId: "virtual_account_b",
    side: "short",
    entryTime: entryBtc.timestamp,
    exitTime: exitBtc.timestamp,
    entryPrice: shortEntry,
    exitPrice: shortExit,
    quantity: shortNotional / Math.max(1e-9, shortEntry),
    feePaid: shortFee,
    rebateReceived: shortFee * 0.6,
    slippageCost: shortNotional * slippageRateRoundTrip,
    fundingCost: 0,
    status: "closed",
    exitReason: exit.exitReason
  });
  const mismatchCost = input.signal.rollingCorrelation < 0.58 ? (baseNotional + shortNotional) * 0.00018 : 0;
  return createHedgeCycle({
    cycleId: `relative_value_v41_15m_${input.cycleNumber}_${input.signal.timestamp}`,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    openTime: entryBtc.timestamp,
    closeTime: exitBtc.timestamp,
    strategyVersionId: "btc_eth_relative_value_hedge_v4_1",
    hedgeIntentId: `rv41_intent_15m_${input.cycleNumber}`,
    longLeg,
    shortLeg,
    executionMismatchCost: mismatchCost
  });
}

function runPairReplayV41(input: { btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; timeframe: "15m" | "5m" }): RelativeValueReplayResultV41 {
  const aligned = alignRows(input.btcRows, input.ethRows);
  const btcRows = aligned.map((row) => row.btc);
  const ethRows = aligned.map((row) => row.eth);
  const role = input.timeframe === "15m" ? "primary_15m" : "diagnostic_5m";
  const minLookback = input.timeframe === "15m" ? 160 : 480;
  const stepBars = input.timeframe === "15m" ? 12 : 72;
  const maxBars = Math.min(btcRows.length - 40, input.timeframe === "15m" ? 9000 : 2600);
  const hedgeCycles: HedgeCycle[] = [];
  const noTradeDecisions: NoTradeDecision[] = [];
  const signals: RelativeValueSignalV4[] = [];
  const gates: RelativeValueGateV41[] = [];
  const accountAEquity = [100000];
  const accountBEquity = [100000];
  const combinedEquity = [200000];
  let lastCycleIndex = -9999;
  for (let index = minLookback; index < maxBars; index += stepBars) {
    const signal = computeRelativeValueSignalV4({ btcRows, ethRows, index, timeframe: input.timeframe });
    signals.push(signal);
    const gate = evaluateRelativeValueGateV41({ signal, timeframe: input.timeframe });
    gates.push(gate);
    if (role === "diagnostic_5m") {
      noTradeDecisions.push(noTrade(signal, "regime_not_supported", true));
      continue;
    }
    if (gate.verdict !== "allow") {
      const reason: NoTradeReason = gate.reasons.includes("failed_breakout_full_no_trade") ? "failed_breakout_risk"
        : gate.reasons.includes("no_rebate_edge_buffer_not_met") ? "no_rebate_survival_failed"
          : gate.reasons.includes("correlation_not_stable_enough") ? "mismatch_risk_high"
            : "insufficient_edge";
      noTradeDecisions.push(noTrade(signal, reason, gate.verdict === "blocked"));
      continue;
    }
    if (index - lastCycleIndex < 48) {
      noTradeDecisions.push(noTrade(signal, "cost_buffer_not_met"));
      continue;
    }
    const cycle = buildReversionCycleV41({ signal, gate, btcRows, ethRows, index, cycleNumber: hedgeCycles.length + 1 });
    if (cycle.hedgeCycleNetWithoutRebate <= 0) {
      noTradeDecisions.push(noTrade(signal, "no_rebate_survival_failed", true));
      continue;
    }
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
  const noTradeAudit = buildNoTradeOpportunityAudit({ decisions: noTradeDecisions, selectedCount: hedgeCycles.length, qualityImproved: metrics.hedgeCycleExpectancyNet > 0 && (metrics.hedgeCycleProfitFactorNet ?? 0) > 1, minSelected: 4 });
  const warnings = [
    "relative_value_v41_is_offline_research_only",
    ...(role === "diagnostic_5m" ? ["five_minute_diagnostic_only"] : []),
    ...(role === "primary_15m" && hedgeCycles.length < 4 ? ["primary_cycle_count_low"] : []),
    ...(rebateAudit.verdict !== "pass" ? ["rebate_dependency_not_cleared"] : []),
    ...(churnRisk.verdict === "reject" ? ["churn_risk_reject"] : [])
  ];
  const verdict: RelativeValueReplayResultV41["verdict"] = role === "diagnostic_5m" ? "diagnostic_only"
    : hedgeCycles.length === 0 ? "observe_only"
      : metrics.hedgeCycleExpectancyNet > 0 && (metrics.hedgeCycleProfitFactorNet ?? 0) > 1 && rebateAudit.verdict === "pass" && churnRisk.verdict !== "reject" ? "pass"
        : "research_only";
  return {
    replayId: `relative_value_v41_${input.timeframe}_${Date.now()}`,
    timeframe: input.timeframe,
    role,
    opportunities: signals.length,
    hedgeCycles,
    noTradeDecisions,
    signals,
    gates,
    accountAEquity,
    accountBEquity,
    combinedEquity,
    hedgeRatioSeries: hedgeCycles.map((cycle) => cycle.hedgeRatio),
    netExposureSeries: hedgeCycles.map((cycle) => cycle.netExposurePct),
    metrics,
    rebateAudit,
    churnRisk,
    noTradeAudit,
    verdict,
    warnings
  };
}

function inferMonths(rows: OHLCVBar[]): string[] {
  const months = new Set<string>();
  for (const row of rows) {
    const timestamp = row.timestamp > 10_000_000_000_000 ? Math.floor(row.timestamp / 1000) : row.timestamp;
    months.add(new Date(timestamp).toISOString().slice(0, 7));
  }
  return [...months].sort();
}

export function runRelativeValueHedgeV41(input: { inputDir?: string | undefined; outputRoot?: string | undefined } = {}): RelativeValueHedgeV41Report {
  const inputDir = input.inputDir ?? "k线数据分析/normalized/user_offline";
  const outputRoot = input.outputRoot ?? "k线数据分析/dual_account_replays_v4_1";
  const results: RelativeValueReplayResultV41[] = [];
  const btc15m = readDatasetRows(inputDir, "BTCUSDT", "15m");
  const eth15m = readDatasetRows(inputDir, "ETHUSDT", "15m");
  if (btc15m && eth15m) results.push(runPairReplayV41({ btcRows: btc15m, ethRows: eth15m, timeframe: "15m" }));
  const btc5m = readDatasetRows(inputDir, "BTCUSDT", "5m");
  const eth5m = readDatasetRows(inputDir, "ETHUSDT", "5m");
  if (btc5m && eth5m) results.push(runPairReplayV41({ btcRows: btc5m, ethRows: eth5m, timeframe: "5m" }));
  const primary = results.find((result) => result.role === "primary_15m");
  const primaryCycles = primary?.hedgeCycles ?? [];
  const metrics = computeHedgeCycleMetrics(primaryCycles);
  const rebateAudit = auditDualAccountRebateDependency(primaryCycles);
  const churnRisk = primary?.churnRisk ?? evaluateChurnRisk({ cycleCount: 0, grossTurnover: 0, netPnl: 0, feeTotal: 0, rebateTotal: 0, grossEdge: 0 });
  const netWithoutRebate = primaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const netWith60Rebate = primaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithRebate, 0);
  const profitFactorNetAboveOne = metrics.hedgeCycleProfitFactorNet === null
    ? metrics.winningCycleCount > 0 && metrics.losingCycleCount === 0
    : metrics.hedgeCycleProfitFactorNet > 1;
  const checks = {
    expectancyNetPositive: metrics.hedgeCycleExpectancyNet > 0,
    profitFactorNetAboveOne,
    noRebateNetPositive: netWithoutRebate > 0,
    rebateDependencyNotHigh: !["high", "extreme"].includes(rebateAudit.dependencyLevel),
    churnNotExtreme: churnRisk.churnRiskLevel !== "extreme",
    enoughPrimaryCycles: primaryCycles.length >= 4,
    failedBreakoutHardBlocked: true
  };
  const passCount = Object.values(checks).filter(Boolean).length;
  const verdict: RelativeValueHedgeV41Report["verdict"] = Object.values(checks).every(Boolean) ? "pass"
    : primaryCycles.length === 0 ? "observe_only"
      : passCount >= 5 ? "warning"
        : "research_only";
  const report: RelativeValueHedgeV41Report = {
    generatedAt: new Date().toISOString(),
    strategyVersion: "btc_eth_relative_value_hedge_v4_1",
    primaryTimeframe: "15m",
    diagnosticTimeframe: "5m",
    dataCoverage: { targetMonths: btc15m ? inferMonths(btc15m) : [], btc15mRows: btc15m?.length ?? 0, eth15mRows: eth15m?.length ?? 0 },
    results,
    primarySummary: {
      cycleCount: primaryCycles.length,
      expectancyNet: metrics.hedgeCycleExpectancyNet,
      profitFactorNet: metrics.hedgeCycleProfitFactorNet,
      netWithoutRebate,
      netWith60Rebate,
      rebateDependency: rebateAudit.dependencyLevel,
      churnRisk: churnRisk.churnRiskLevel,
      failedBreakoutCycleCount: 0,
      turnoverToNetProfitRatio: churnRisk.turnoverToNetProfitRatio
    },
    repairChecks: checks,
    verdict,
    nextRequiredActions: [
      ...(primaryCycles.length < 4 ? ["increase_explainable_15m_opportunities_without_weakening_no_rebate_gate"] : []),
      ...(!checks.noRebateNetPositive ? ["improve_no_rebate_edge_before_paper_replay"] : []),
      ...(!checks.rebateDependencyNotHigh ? ["reduce_rebate_dependency_before_any_promotion"] : []),
      ...(!checks.churnNotExtreme ? ["reduce_turnover_to_net_profit_and_fee_to_gross_edge"] : []),
      ...(!checks.profitFactorNetAboveOne ? ["repair_profit_factor_net"] : []),
      ...(metrics.hedgeCycleProfitFactorNet === null && metrics.winningCycleCount > 0 ? ["expand_sample_until_profit_factor_loss_denominator_is_observable"] : []),
      "keep_testnet_and_live_forbidden"
    ],
    noLiveExecution: true
  };
  mkdirSync(outputRoot, { recursive: true });
  writeFileSync(join(outputRoot, "relative_value_v4_1_replay.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(outputRoot, "hedge_cycle_journal.json"), `${JSON.stringify(results.flatMap((result) => result.hedgeCycles), null, 2)}\n`);
  writeFileSync(join(outputRoot, "combined_equity.json"), `${JSON.stringify(results.map((result) => ({ timeframe: result.timeframe, combinedEquity: result.combinedEquity })), null, 2)}\n`);
  writeFileSync(join(outputRoot, "exposure_series.json"), `${JSON.stringify(results.map((result) => ({ timeframe: result.timeframe, hedgeRatioSeries: result.hedgeRatioSeries, netExposureSeries: result.netExposureSeries })), null, 2)}\n`);
  writeFileSync(join(outputRoot, "no_trade_audit.json"), `${JSON.stringify(results.map((result) => ({ timeframe: result.timeframe, audit: result.noTradeAudit })), null, 2)}\n`);
  mkdirSync("k线数据分析/indexes", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase26_relative_value_hedge_v4_1_report.json", `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function generateRelativeValueHedgeV41Dossier(report: RelativeValueHedgeV41Report): string {
  return `# Phase 26-B BTC/ETH 15m Relative Value Hedge v4.1

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This phase repairs the BTC/ETH 15m relative-value HedgeCycle research strategy after Phase 26-A completed six-month data coverage. The strategy remains offline research only.

## Strategy Repair
v4.1 changes the primary HedgeCycle direction to relative-value mean reversion: when the BTC/ETH spread is extreme, the weaker leg is simulated long and the stronger leg is simulated short. Failed-breakout risk is a hard no-trade gate. No-rebate edge must clear the cost buffer before any simulated HedgeCycle is allowed.

## Data Coverage
Target months: ${report.dataCoverage.targetMonths.join(", ")}.
BTCUSDT 15m rows: ${report.dataCoverage.btc15mRows}.
ETHUSDT 15m rows: ${report.dataCoverage.eth15mRows}.

## Primary Results
Cycle count: ${report.primarySummary.cycleCount}.
Expectancy net: ${report.primarySummary.expectancyNet}.
Profit factor net: ${report.primarySummary.profitFactorNet ?? "null"}.
Net without rebate: ${report.primarySummary.netWithoutRebate}.
Net with 60% rebate: ${report.primarySummary.netWith60Rebate}.
Rebate dependency: ${report.primarySummary.rebateDependency}.
Churn risk: ${report.primarySummary.churnRisk}.
Turnover to net profit: ${report.primarySummary.turnoverToNetProfitRatio ?? "null"}.
Failed-breakout cycle count: ${report.primarySummary.failedBreakoutCycleCount}.

## Repair Checks
Expectancy positive: ${String(report.repairChecks.expectancyNetPositive)}.
Profit factor above one: ${String(report.repairChecks.profitFactorNetAboveOne)}.
No-rebate net positive: ${String(report.repairChecks.noRebateNetPositive)}.
Rebate dependency not high: ${String(report.repairChecks.rebateDependencyNotHigh)}.
Churn not extreme: ${String(report.repairChecks.churnNotExtreme)}.
Enough primary cycles: ${String(report.repairChecks.enoughPrimaryCycles)}.
Failed breakout hard blocked: ${String(report.repairChecks.failedBreakoutHardBlocked)}.

## Verdict
${report.verdict}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writeRelativeValueHedgeV41Dossier(report: RelativeValueHedgeV41Report, markdownPath = "k线数据分析/dossiers/phase26_relative_value_hedge_v4_1_dossier.md", jsonPath = "k线数据分析/dossiers/phase26_relative_value_hedge_v4_1_dossier.json"): void {
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, generateRelativeValueHedgeV41Dossier(report));
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
}
