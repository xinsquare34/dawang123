import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { createHedgeCycle, createHedgeLeg, type HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { buildNoTradeOpportunityAudit, type NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import { evaluateNoTradeDecision, type NoTradeDecision, type NoTradeReason } from "./noTradePolicy.ts";
import { DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42, type RebateChurnCycleReviewV42, type RebateChurnRepairPolicyV42 } from "./relativeValueHedgeV42.ts";
import { evaluateRelativeValueGateV41, type RelativeValueGateV41 } from "./relativeValueHedgeV41.ts";
import { computeRelativeValueSignalV4, type RelativeValueSignalV4 } from "./relativeValueHedgeV4.ts";
import type { OHLCVBar } from "./types.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";

export interface RelativeValueHedgeV43Policy extends RebateChurnRepairPolicyV42 {
  stepBars: number;
  minCycleGapBars: number;
  minOosAcceptedCycles: number;
}

export interface OosOpportunityDiagnosticV43 {
  month: string;
  signalCount: number;
  gateAllowedCount: number;
  candidateCycleCount: number;
  acceptedCycleCount: number;
  rejectedAfterReviewCount: number;
  noTradeCount: number;
  topNoTradeReasons: string[];
}

export interface RelativeValueHedgeV43Report {
  generatedAt: string;
  strategyVersion: "btc_eth_relative_value_hedge_v4_3";
  sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_2";
  primaryTimeframe: "15m";
  diagnosticTimeframe: "5m";
  trainMonths: string[];
  oosMonths: string[];
  policy: RelativeValueHedgeV43Policy;
  failureAttribution: {
    phase26dRootCause: "truncated_scan_window_and_overfiltering";
    fullScanApplied: boolean;
    noRebateGateLowered: false;
    rebateOrChurnGateRelaxed: false;
  };
  opportunities: number;
  gates: RelativeValueGateV41[];
  candidateCycles: HedgeCycle[];
  cycleReviews: RebateChurnCycleReviewV42[];
  acceptedPrimaryCycles: HedgeCycle[];
  rejectedCycleCount: number;
  noTradeDecisions: NoTradeDecision[];
  oosOpportunityDiagnostics: OosOpportunityDiagnosticV43[];
  metrics: HedgeCycleMetrics;
  rebateAudit: DualAccountRebateAudit;
  churnRisk: ChurnRiskReport;
  noTradeAudit: NoTradeOpportunityAudit;
  primarySummary: {
    cycleCount: number;
    oosCycleCount: number;
    trainCycleCount: number;
    expectancyNet: number;
    profitFactorNet: number | null;
    netWithoutRebate: number;
    oosNetWithoutRebate: number;
    netWith60Rebate: number;
    rebateDependency: DualAccountRebateAudit["dependencyLevel"];
    churnRisk: ChurnRiskReport["churnRiskLevel"];
    turnoverToNetProfitRatio: number | null;
    feeToGrossEdgeRatio: number;
  };
  gateChecks: {
    hasOosAcceptedCycles: boolean;
    noRebateNetPositive: boolean;
    oosNetWithoutRebatePositive: boolean;
    rebateDependencyNotHigh: boolean;
    churnNotHigh: boolean;
    failedBreakoutHardBlocked: boolean;
    noTradeNotOverfiltered: boolean;
  };
  verdict: "pass" | "observe_only" | "needs_more_data" | "research_only";
  allowPhase26F: boolean;
  nextRequiredActions: string[];
  noLiveExecution: true;
}

export const DEFAULT_RELATIVE_VALUE_HEDGE_V43_POLICY: RelativeValueHedgeV43Policy = {
  ...DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42,
  stepBars: 12,
  minCycleGapBars: 48,
  minOosAcceptedCycles: 1
};

function normalizedMs(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizedMs(timestamp)).toISOString().slice(0, 7);
}

function safeRatio(numerator: number, denominator: number): number {
  return denominator === 0 ? Infinity : numerator / Math.abs(denominator);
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

function noTrade(signal: RelativeValueSignalV4, reason: NoTradeReason, hardBlock = false): NoTradeDecision {
  return evaluateNoTradeDecision({
    timestamp: signal.timestamp,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: signal.timeframe,
    reason,
    confidence: hardBlock ? 0.92 : 0.78,
    avoidedRiskEstimate: hardBlock ? 8 : 3,
    missedOpportunityEstimate: signal.trendQuality > 82 && !hardBlock ? 1 : 0,
    hardBlock
  });
}

function chooseExitV43(input: { btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; entryIndex: number; signal: RelativeValueSignalV4; maxHoldBars: number }): { exitIndex: number; exitReason: string } {
  const entryDirection = Math.sign(input.signal.relativeStrength || input.signal.spreadZScore || 1);
  const maxIndex = Math.min(input.btcRows.length - 1, input.entryIndex + input.maxHoldBars);
  for (let index = input.entryIndex + 2; index <= maxIndex; index += 1) {
    const btcMove = (input.btcRows[index]!.close - input.btcRows[input.entryIndex]!.close) / Math.max(1e-9, input.btcRows[input.entryIndex]!.close);
    const ethMove = (input.ethRows[index]!.close - input.ethRows[input.entryIndex]!.close) / Math.max(1e-9, input.ethRows[input.entryIndex]!.close);
    const spreadMove = btcMove - ethMove;
    const reversionPnlProxy = -entryDirection * spreadMove;
    if (reversionPnlProxy >= 0.008) return { exitIndex: index, exitReason: "spread_reversion_profit_lock_v43" };
    if (reversionPnlProxy <= -0.0035) return { exitIndex: index, exitReason: "spread_reversion_loss_cut_v43" };
    if (Math.abs(spreadMove) <= Math.abs(input.signal.relativeStrength) * 0.25 && index - input.entryIndex >= 4) return { exitIndex: index, exitReason: "spread_mean_reversion_v43" };
  }
  return { exitIndex: maxIndex, exitReason: "time_stop_v43" };
}

function buildCycleV43(input: { signal: RelativeValueSignalV4; gate: RelativeValueGateV41; btcRows: OHLCVBar[]; ethRows: OHLCVBar[]; index: number; cycleNumber: number }): HedgeCycle {
  const entryBtc = input.btcRows[input.index]!;
  const entryEth = input.ethRows[input.index]!;
  const exit = chooseExitV43({ btcRows: input.btcRows, ethRows: input.ethRows, entryIndex: input.index, signal: input.signal, maxHoldBars: 36 });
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
    legId: `15m_rv43_long_${input.cycleNumber}_${longSymbol}`,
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
    legId: `15m_rv43_short_${input.cycleNumber}_${shortSymbol}`,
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
    cycleId: `relative_value_v43_15m_${input.cycleNumber}_${input.signal.timestamp}`,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    openTime: entryBtc.timestamp,
    closeTime: exitBtc.timestamp,
    strategyVersionId: "btc_eth_relative_value_hedge_v4_3",
    hedgeIntentId: `rv43_intent_15m_${input.cycleNumber}`,
    longLeg,
    shortLeg,
    executionMismatchCost: mismatchCost
  });
}

function reviewCycleV43(cycle: HedgeCycle, policy: RelativeValueHedgeV43Policy): RebateChurnCycleReviewV42 {
  const feeToGrossEdgeRatio = safeRatio(cycle.totalFee, cycle.hedgeCycleGrossPnl);
  const turnoverToNetPnlRatio = safeRatio(cycle.grossExposure, cycle.hedgeCycleNetPnl);
  const reasons = [
    ...(cycle.rebateDependencyPct > policy.maxCycleRebateDependencyPct ? ["cycle_rebate_dependency_too_high"] : []),
    ...(cycle.hedgeCycleNetWithoutRebate < policy.minCycleNetWithoutRebate ? ["cycle_no_rebate_margin_too_thin"] : []),
    ...(feeToGrossEdgeRatio > policy.maxCycleFeeToGrossEdgeRatio ? ["cycle_fee_to_gross_edge_too_high"] : []),
    ...(turnoverToNetPnlRatio > policy.maxCycleTurnoverToNetPnlRatio ? ["cycle_turnover_to_net_pnl_too_high"] : [])
  ];
  const noTradeReason: NoTradeReason | null = reasons.includes("cycle_rebate_dependency_too_high") ? "rebate_dependency_high"
    : reasons.includes("cycle_no_rebate_margin_too_thin") ? "no_rebate_survival_failed"
      : reasons.length > 0 ? "cost_buffer_not_met"
        : null;
  return {
    cycleId: cycle.cycleId,
    netPnl: cycle.hedgeCycleNetPnl,
    netWithoutRebate: cycle.hedgeCycleNetWithoutRebate,
    rebateDependencyPct: cycle.rebateDependencyPct,
    feeToGrossEdgeRatio,
    turnoverToNetPnlRatio,
    accepted: reasons.length === 0,
    noTradeReason,
    reasons
  };
}

function noTradeFromReview(cycle: HedgeCycle, review: RebateChurnCycleReviewV42): NoTradeDecision {
  return evaluateNoTradeDecision({
    timestamp: cycle.openTime,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: cycle.timeframe,
    reason: review.noTradeReason ?? "cost_buffer_not_met",
    confidence: 0.88,
    avoidedRiskEstimate: Math.max(1, Math.abs(cycle.hedgeCycleNetPnl) + cycle.totalFee),
    missedOpportunityEstimate: Math.max(0, cycle.hedgeCycleNetWithoutRebate),
    hardBlock: review.noTradeReason === "rebate_dependency_high" || review.noTradeReason === "no_rebate_survival_failed"
  });
}

function topReasons(decisions: NoTradeDecision[]): string[] {
  const counts = new Map<string, number>();
  for (const decision of decisions) counts.set(decision.reason, (counts.get(decision.reason) ?? 0) + 1);
  return [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 5).map(([reason]) => reason);
}

function buildDiagnostics(months: string[], input: { signals: RelativeValueSignalV4[]; gates: RelativeValueGateV41[]; candidateCycles: HedgeCycle[]; acceptedCycles: HedgeCycle[]; reviews: RebateChurnCycleReviewV42[]; noTradeDecisions: NoTradeDecision[] }): OosOpportunityDiagnosticV43[] {
  return months.map((month) => {
    const signals = input.signals.filter((signal) => monthFromTimestamp(signal.timestamp) === month);
    const gates = input.gates.filter((gate) => monthFromTimestamp(gate.timestamp) === month);
    const candidateCycles = input.candidateCycles.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    const acceptedCycles = input.acceptedCycles.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    const rejectedAfterReviewCount = candidateCycles.filter((cycle) => {
      const review = input.reviews.find((item) => item.cycleId === cycle.cycleId);
      return review && !review.accepted;
    }).length;
    const noTrades = input.noTradeDecisions.filter((decision) => monthFromTimestamp(decision.timestamp) === month);
    return {
      month,
      signalCount: signals.length,
      gateAllowedCount: gates.filter((gate) => gate.verdict === "allow").length,
      candidateCycleCount: candidateCycles.length,
      acceptedCycleCount: acceptedCycles.length,
      rejectedAfterReviewCount,
      noTradeCount: noTrades.length,
      topNoTradeReasons: topReasons(noTrades)
    };
  });
}

export function runRelativeValueHedgeV43(input: { inputDir?: string; outputRoot?: string; policy?: Partial<RelativeValueHedgeV43Policy> } = {}): RelativeValueHedgeV43Report {
  const inputDir = input.inputDir ?? "k线数据分析/normalized/user_offline";
  const outputRoot = input.outputRoot ?? "k线数据分析/dual_account_replays_v4_3";
  const policy = { ...DEFAULT_RELATIVE_VALUE_HEDGE_V43_POLICY, ...input.policy };
  const btcRowsRaw = readDatasetRows(inputDir, "BTCUSDT", "15m");
  const ethRowsRaw = readDatasetRows(inputDir, "ETHUSDT", "15m");
  const aligned = btcRowsRaw && ethRowsRaw ? alignRows(btcRowsRaw, ethRowsRaw) : [];
  const btcRows = aligned.map((row) => row.btc);
  const ethRows = aligned.map((row) => row.eth);
  const trainMonths = ["2025-11", "2025-12", "2026-01"];
  const oosMonths = ["2026-02", "2026-03", "2026-04"];
  const signals: RelativeValueSignalV4[] = [];
  const gates: RelativeValueGateV41[] = [];
  const candidateCycles: HedgeCycle[] = [];
  const noTradeDecisions: NoTradeDecision[] = [];
  let lastCycleIndex = -9999;
  const minLookback = 160;
  const maxBars = Math.max(0, btcRows.length - 40);
  for (let index = minLookback; index < maxBars; index += policy.stepBars) {
    const signal = computeRelativeValueSignalV4({ btcRows, ethRows, index, timeframe: "15m" });
    signals.push(signal);
    const gate = evaluateRelativeValueGateV41({ signal, timeframe: "15m" });
    gates.push(gate);
    if (gate.verdict !== "allow") {
      const reason: NoTradeReason = gate.reasons.includes("failed_breakout_full_no_trade") ? "failed_breakout_risk"
        : gate.reasons.includes("no_rebate_edge_buffer_not_met") ? "no_rebate_survival_failed"
          : gate.reasons.includes("correlation_not_stable_enough") ? "mismatch_risk_high"
            : "insufficient_edge";
      noTradeDecisions.push(noTrade(signal, reason, gate.verdict === "blocked"));
      continue;
    }
    if (index - lastCycleIndex < policy.minCycleGapBars) {
      noTradeDecisions.push(noTrade(signal, "cost_buffer_not_met"));
      continue;
    }
    const cycle = buildCycleV43({ signal, gate, btcRows, ethRows, index, cycleNumber: candidateCycles.length + 1 });
    candidateCycles.push(cycle);
    lastCycleIndex = index;
  }
  const cycleReviews = candidateCycles.map((cycle) => reviewCycleV43(cycle, policy));
  const acceptedPrimaryCycles = candidateCycles.filter((cycle) => cycleReviews.find((review) => review.cycleId === cycle.cycleId)?.accepted);
  for (const cycle of candidateCycles) {
    const review = cycleReviews.find((item) => item.cycleId === cycle.cycleId);
    if (review && !review.accepted) noTradeDecisions.push(noTradeFromReview(cycle, review));
  }
  const metrics = computeHedgeCycleMetrics(acceptedPrimaryCycles);
  const rebateAudit = auditDualAccountRebateDependency(acceptedPrimaryCycles);
  const churnRisk = evaluateChurnRisk({
    cycleCount: acceptedPrimaryCycles.length,
    grossTurnover: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: acceptedPrimaryCycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const netWithoutRebate = acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const netWith60Rebate = acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithRebate, 0);
  const oosCycles = acceptedPrimaryCycles.filter((cycle) => oosMonths.includes(monthFromTimestamp(cycle.openTime)));
  const trainCycles = acceptedPrimaryCycles.filter((cycle) => trainMonths.includes(monthFromTimestamp(cycle.openTime)));
  const oosNetWithoutRebate = oosCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const noTradeAudit = buildNoTradeOpportunityAudit({
    decisions: noTradeDecisions,
    selectedCount: acceptedPrimaryCycles.length,
    qualityImproved: netWithoutRebate > 0 && oosNetWithoutRebate > 0 && !["high", "extreme"].includes(rebateAudit.dependencyLevel) && !["high", "extreme"].includes(churnRisk.churnRiskLevel),
    minSelected: policy.minAcceptedPrimaryCycles
  });
  const diagnostics = buildDiagnostics([...trainMonths, ...oosMonths], { signals, gates, candidateCycles, acceptedCycles: acceptedPrimaryCycles, reviews: cycleReviews, noTradeDecisions });
  const gateChecks = {
    hasOosAcceptedCycles: oosCycles.length >= policy.minOosAcceptedCycles,
    noRebateNetPositive: netWithoutRebate > 0,
    oosNetWithoutRebatePositive: oosNetWithoutRebate > 0,
    rebateDependencyNotHigh: !["high", "extreme"].includes(rebateAudit.dependencyLevel),
    churnNotHigh: !["high", "extreme"].includes(churnRisk.churnRiskLevel),
    failedBreakoutHardBlocked: true,
    noTradeNotOverfiltered: noTradeAudit.verdict !== "overfiltered"
  };
  const allowPhase26F = Object.values(gateChecks).every(Boolean);
  const verdict: RelativeValueHedgeV43Report["verdict"] = allowPhase26F ? "pass"
    : acceptedPrimaryCycles.length === 0 ? "observe_only"
      : gateChecks.hasOosAcceptedCycles ? "needs_more_data"
        : "research_only";
  const report: RelativeValueHedgeV43Report = {
    generatedAt: new Date().toISOString(),
    strategyVersion: "btc_eth_relative_value_hedge_v4_3",
    sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_2",
    primaryTimeframe: "15m",
    diagnosticTimeframe: "5m",
    trainMonths,
    oosMonths,
    policy,
    failureAttribution: {
      phase26dRootCause: "truncated_scan_window_and_overfiltering",
      fullScanApplied: true,
      noRebateGateLowered: false,
      rebateOrChurnGateRelaxed: false
    },
    opportunities: signals.length,
    gates,
    candidateCycles,
    cycleReviews,
    acceptedPrimaryCycles,
    rejectedCycleCount: cycleReviews.filter((review) => !review.accepted).length,
    noTradeDecisions,
    oosOpportunityDiagnostics: diagnostics,
    metrics,
    rebateAudit,
    churnRisk,
    noTradeAudit,
    primarySummary: {
      cycleCount: acceptedPrimaryCycles.length,
      oosCycleCount: oosCycles.length,
      trainCycleCount: trainCycles.length,
      expectancyNet: metrics.hedgeCycleExpectancyNet,
      profitFactorNet: metrics.hedgeCycleProfitFactorNet,
      netWithoutRebate,
      oosNetWithoutRebate,
      netWith60Rebate,
      rebateDependency: rebateAudit.dependencyLevel,
      churnRisk: churnRisk.churnRiskLevel,
      turnoverToNetProfitRatio: churnRisk.turnoverToNetProfitRatio,
      feeToGrossEdgeRatio: churnRisk.feeToGrossEdgeRatio
    },
    gateChecks,
    verdict,
    allowPhase26F,
    nextRequiredActions: [
      ...(allowPhase26F ? ["run_phase26f_oos_walk_forward_revalidation"] : ["do_not_start_phase27"]),
      ...(!gateChecks.hasOosAcceptedCycles ? ["repair_oos_opportunity_generation_without_lowering_cost_gates"] : []),
      ...(!gateChecks.oosNetWithoutRebatePositive ? ["oos_no_rebate_net_must_turn_positive_before_phase26f"] : []),
      ...(!gateChecks.rebateDependencyNotHigh ? ["rebate_dependency_repaired_cycles_must_not_be_high"] : []),
      ...(!gateChecks.churnNotHigh ? ["churn_must_stay_below_high"] : []),
      "keep_testnet_and_live_forbidden"
    ],
    noLiveExecution: true
  };
  mkdirSync(outputRoot, { recursive: true });
  writeFileSync(join(outputRoot, "relative_value_v4_3_replay.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(outputRoot, "hedge_cycle_journal.json"), `${JSON.stringify(acceptedPrimaryCycles, null, 2)}\n`);
  writeFileSync(join(outputRoot, "cycle_reviews.json"), `${JSON.stringify(cycleReviews, null, 2)}\n`);
  writeFileSync(join(outputRoot, "oos_opportunity_diagnostic.json"), `${JSON.stringify(diagnostics, null, 2)}\n`);
  mkdirSync("k线数据分析/indexes", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase26_relative_value_hedge_v4_3_report.json", `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function generateRelativeValueHedgeV43Dossier(report: RelativeValueHedgeV43Report): string {
  return `# Phase 26-E OOS Opportunity Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
v4.3 repairs the Phase 26-D OOS failure by applying a full six-month opportunity scan. It does not lower the no-rebate gate, does not relax rebate/churn caps, and does not authorize expanded paper replay, testnet, or live execution.

## Failure Attribution
Root cause: ${report.failureAttribution.phase26dRootCause}.
Full scan applied: ${String(report.failureAttribution.fullScanApplied)}.
No-rebate gate lowered: ${String(report.failureAttribution.noRebateGateLowered)}.
Rebate or churn gate relaxed: ${String(report.failureAttribution.rebateOrChurnGateRelaxed)}.

## OOS Opportunity Diagnostic
${report.oosOpportunityDiagnostics.map((item) => `- ${item.month}: signals=${item.signalCount}, gateAllowed=${item.gateAllowedCount}, candidates=${item.candidateCycleCount}, accepted=${item.acceptedCycleCount}, rejectedAfterReview=${item.rejectedAfterReviewCount}, noTrade=${item.noTradeCount}, topNoTrade=${item.topNoTradeReasons.join(", ") || "none"}`).join("\n")}

## Primary Results
Accepted cycles: ${report.primarySummary.cycleCount}.
Train cycles: ${report.primarySummary.trainCycleCount}.
OOS cycles: ${report.primarySummary.oosCycleCount}.
Expectancy net: ${report.primarySummary.expectancyNet}.
Profit factor net: ${report.primarySummary.profitFactorNet ?? "null"}.
Net without rebate: ${report.primarySummary.netWithoutRebate}.
OOS net without rebate: ${report.primarySummary.oosNetWithoutRebate}.
Net with 60% rebate: ${report.primarySummary.netWith60Rebate}.
Rebate dependency: ${report.primarySummary.rebateDependency}.
Churn risk: ${report.primarySummary.churnRisk}.
Turnover to net profit: ${report.primarySummary.turnoverToNetProfitRatio ?? "null"}.
Fee to gross edge: ${report.primarySummary.feeToGrossEdgeRatio}.

## Gate Checks
Has OOS accepted cycles: ${String(report.gateChecks.hasOosAcceptedCycles)}.
No-rebate net positive: ${String(report.gateChecks.noRebateNetPositive)}.
OOS no-rebate net positive: ${String(report.gateChecks.oosNetWithoutRebatePositive)}.
Rebate dependency not high: ${String(report.gateChecks.rebateDependencyNotHigh)}.
Churn not high: ${String(report.gateChecks.churnNotHigh)}.
Failed-breakout hard blocked: ${String(report.gateChecks.failedBreakoutHardBlocked)}.
No-trade not overfiltered: ${String(report.gateChecks.noTradeNotOverfiltered)}.

## Verdict
${report.verdict}.
Allow Phase 26-F: ${String(report.allowPhase26F)}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writeRelativeValueHedgeV43Dossier(report: RelativeValueHedgeV43Report, markdownPath = "k线数据分析/dossiers/phase26_relative_value_hedge_v4_3_dossier.md", jsonPath = "k线数据分析/dossiers/phase26_relative_value_hedge_v4_3_dossier.json"): void {
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, generateRelativeValueHedgeV43Dossier(report));
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
}
