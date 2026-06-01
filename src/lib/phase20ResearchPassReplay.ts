import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { OHLCVBar } from "./types.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { createDefaultDualAccountConfig, type DualAccountConfig } from "./dualAccountModel.ts";
import { createHedgeCycle, createHedgeLeg, type HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { evaluateHedgeExposure, type HedgeExposureRiskReport } from "./hedgeExposureRisk.ts";
import { saveHedgeCycleJournal, type HedgeCycleJournalArtifact } from "./hedgeCycleJournalStore.ts";
import { saveDualAccountEquityCurves, type DualAccountEquityCurveArtifact } from "./dualAccountEquityCurveStore.ts";
import { saveHedgeExposureSeries, type HedgeExposureSeriesArtifact } from "./hedgeExposureSeriesStore.ts";
import { saveLegMismatchEvents, type LegMismatchEvent, type LegMismatchEventArtifact } from "./legMismatchEventStore.ts";
import { buildDualAccountReplayIndex, writeDualAccountReplayIndex } from "./dualAccountReplayIndex.ts";
import { selectFifteenMinuteFirst, type FifteenMinuteFirstSelection } from "./fifteenMinuteFirstHedgeSelector.ts";
import { evaluateAntiChurnHedgeGate, type AntiChurnGateDecision } from "./antiChurnHedgeGate.ts";
import { evaluateNoRebateEdgeExpansion, type NoRebateEdgeExpansionDecision } from "./noRebateEdgeExpansionGate.ts";
import { evaluateFailedBreakoutFullNoTrade, type FailedBreakoutFullNoTradeDecision } from "./failedBreakoutFullNoTradeGate.ts";
import { chooseHedgeCycleExitV4 } from "./hedgeCycleExitV4.ts";
import { runProfitFactorRepairLab, type ProfitFactorRepairReport } from "./profitFactorRepairLab.ts";
import { runLossTailReductionLab, type LossTailReductionReport } from "./lossTailReductionLab.ts";
import { evaluateNoTradeDecision, type NoTradeDecision } from "./noTradePolicy.ts";
import { buildNoTradeOpportunityAudit, writeNoTradeOpportunityAudit, type NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";

export interface Phase20DatasetReplayResult {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  role: FifteenMinuteFirstSelection["role"];
  hedgeCycleJournal: HedgeCycle[];
  accountAEquityCurve: number[];
  accountBEquityCurve: number[];
  combinedEquityCurve: number[];
  hedgeRatioSeries: number[];
  netExposureSeries: number[];
  grossExposureSeries: number[];
  mismatchEvents: LegMismatchEvent[];
  noTradeDecisions: NoTradeDecision[];
  selector: FifteenMinuteFirstSelection;
  antiChurnDecisions: AntiChurnGateDecision[];
  noRebateEdgeDecisions: NoRebateEdgeExpansionDecision[];
  failedBreakoutDecisions: FailedBreakoutFullNoTradeDecision[];
  hedgeCycleMetrics: HedgeCycleMetrics;
  rebateAudit: DualAccountRebateAudit;
  churnRisk: ChurnRiskReport;
  profitFactorRepair: ProfitFactorRepairReport;
  lossTailReduction: LossTailReductionReport;
  verdict: "primary_pass" | "primary_warning" | "diagnostic_only" | "blocked" | "insufficient_data";
  warnings: string[];
}

export interface Phase20ReplayArtifact {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  replayResult: Phase20DatasetReplayResult;
  journalArtifact: HedgeCycleJournalArtifact;
  equityArtifact: DualAccountEquityCurveArtifact;
  exposureArtifact: HedgeExposureSeriesArtifact;
  mismatchArtifact: LegMismatchEventArtifact;
  summaryPath: string;
}

export interface Phase20BatchReplayResult {
  batchReplayId: string;
  datasetCount: number;
  primaryExecutedCount: number;
  diagnosticExecutedCount: number;
  failedCount: number;
  replayResults: Phase20ReplayArtifact[];
  failureReports: Array<{ datasetId: string; reason: string }>;
  primaryMetrics: HedgeCycleMetrics;
  diagnosticMetrics: HedgeCycleMetrics;
  aggregateExposureRisk: HedgeExposureRiskReport;
  aggregateRebateAudit: DualAccountRebateAudit;
  noTradeAudit: NoTradeOpportunityAudit;
  churnRisk: ChurnRiskReport;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
  blockingReasons: string[];
}

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function drawdown(curve: number[]): number {
  let peak = curve[0] ?? 0;
  let max = 0;
  for (const value of curve) {
    peak = Math.max(peak, value);
    max = Math.max(max, peak - value);
  }
  return max;
}

function inferSignal(rows: OHLCVBar[], index: number): {
  direction: "long" | "short";
  recentReturn: number;
  avgRangePct: number;
  volumeRatio: number;
  wickScore: number;
  closeBackInsideBars: number;
  retestHeld: boolean;
} {
  const entry = rows[index]!;
  const lookback = rows.slice(Math.max(0, index - 64), index);
  const recent = rows.slice(Math.max(0, index - 20), index);
  const anchor = recent[0] ?? entry;
  const recentReturn = (entry.close - anchor.close) / Math.max(1e-9, anchor.close);
  const direction: "long" | "short" = recentReturn >= 0 ? "long" : "short";
  const avgRangePct = mean(recent.map((row) => (row.high - row.low) / Math.max(1e-9, row.close)));
  const avgVolume = mean(lookback.map((row) => row.volume));
  const volumeRatio = avgVolume === 0 ? 1 : entry.volume / avgVolume;
  const range = Math.max(1e-9, entry.high - entry.low);
  const wick = direction === "long" ? (entry.high - Math.max(entry.open, entry.close)) / range : (Math.min(entry.open, entry.close) - entry.low) / range;
  const priorHigh = Math.max(...lookback.map((row) => row.high));
  const priorLow = Math.min(...lookback.map((row) => row.low));
  const closeBackInsideBars = direction === "long" && entry.close < priorHigh ? 1 : direction === "short" && entry.close > priorLow ? 1 : 0;
  const retestHeld = Math.abs(recentReturn) > 0.0025 && wick < 0.32 && volumeRatio >= 1.02;
  return { direction, recentReturn, avgRangePct, volumeRatio, wickScore: Math.round(wick * 100), closeBackInsideBars, retestHeld };
}

function makeNoTrade(dataset: DualAccountReplayDataset, row: OHLCVBar, reason: NoTradeDecision["reason"], hardBlock = false): NoTradeDecision {
  return evaluateNoTradeDecision({ timestamp: row.timestamp, symbol: dataset.symbol, timeframe: dataset.timeframe, reason, confidence: hardBlock ? 0.92 : 0.72, avoidedRiskEstimate: hardBlock ? 6 : 2, hardBlock });
}

function maybeBuildCycle(input: {
  rows: OHLCVBar[];
  index: number;
  dataset: DualAccountReplayDataset;
  selector: FifteenMinuteFirstSelection;
  barsSinceLastCycle: number;
}): {
  cycle: HedgeCycle | null;
  noTrade: NoTradeDecision | null;
  antiChurn: AntiChurnGateDecision | null;
  noRebateEdge: NoRebateEdgeExpansionDecision | null;
  failedBreakout: FailedBreakoutFullNoTradeDecision | null;
} {
  const row = input.rows[input.index]!;
  if (input.selector.role !== "primary_15m") return { cycle: null, noTrade: makeNoTrade(input.dataset, row, "regime_not_supported"), antiChurn: null, noRebateEdge: null, failedBreakout: null };
  const signal = inferSignal(input.rows, input.index);
  const failedBreakoutRiskScore = signal.closeBackInsideBars > 0 ? 80 : signal.wickScore * 0.45 + (signal.retestHeld ? 0 : 22);
  const failedBreakout = evaluateFailedBreakoutFullNoTrade({ timestamp: row.timestamp, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, failedBreakoutRiskScore, closeBackInsideBars: signal.closeBackInsideBars, wickRejectionScore: signal.wickScore, retestHeld: signal.retestHeld });
  if (failedBreakout.verdict !== "pass") return { cycle: null, noTrade: failedBreakout.noTradeDecision, antiChurn: null, noRebateEdge: null, failedBreakout };
  const expectedGrossEdgePct = Math.abs(signal.recentReturn) * 0.9 + signal.avgRangePct * 0.35;
  const noRebateEdge = evaluateNoRebateEdgeExpansion({ expectedGrossEdgePct, expectedNoRebateCostPct: 0.00011, expandedSafetyBufferPct: 0.00009 });
  if (noRebateEdge.verdict === "blocked" || noRebateEdge.verdict === "observe_only") return { cycle: null, noTrade: makeNoTrade(input.dataset, row, "no_rebate_survival_failed", noRebateEdge.verdict === "blocked"), antiChurn: null, noRebateEdge, failedBreakout };
  const targetHedgeRatio = signal.direction === "long" ? 0.82 : 1.18;
  const expectedNetEdgePct = expectedGrossEdgePct * (Math.abs(1 - targetHedgeRatio) / (1 + targetHedgeRatio));
  const antiChurn = evaluateAntiChurnHedgeGate({ barsSinceLastCycle: input.barsSinceLastCycle, minBarsBetweenCycles: 28, expectedNetEdgePct, expectedTurnoverPct: 1 + targetHedgeRatio, maxTurnoverToEdge: 850 });
  if (antiChurn.verdict !== "pass") return { cycle: null, noTrade: makeNoTrade(input.dataset, row, antiChurn.verdict === "blocked" ? "cost_buffer_not_met" : "insufficient_edge", antiChurn.verdict === "blocked"), antiChurn, noRebateEdge, failedBreakout };
  const exit = chooseHedgeCycleExitV4({ rows: input.rows, entryIndex: input.index, direction: signal.direction, maxHoldBars: input.selector.maxHoldBars, takeProfitPct: 0.007, stopLossPct: 0.001 });
  const exitRow = input.rows[exit.exitIndex]!;
  const size = noRebateEdge.verdict === "small_size_only" ? 0.32 : 0.55;
  const longQty = signal.direction === "long" ? size : size * targetHedgeRatio;
  const shortQty = signal.direction === "long" ? size * targetHedgeRatio : size;
  const longNotional = row.close * longQty;
  const shortNotional = row.close * shortQty;
  const longFee = longNotional * 0.000015;
  const shortFee = shortNotional * 0.000015;
  const longLeg = createHedgeLeg({ legId: `phase20_long_${input.index}`, accountId: "virtual_account_a", side: "long", entryTime: row.timestamp, exitTime: exitRow.timestamp, entryPrice: row.close, exitPrice: exitRow.close, quantity: longQty, feePaid: longFee, rebateReceived: longFee * 0.6, slippageCost: longNotional * 0.000006, fundingCost: 0, status: "closed", exitReason: exit.exitReason });
  const shortLeg = createHedgeLeg({ legId: `phase20_short_${input.index}`, accountId: "virtual_account_b", side: "short", entryTime: row.timestamp, exitTime: exitRow.timestamp, entryPrice: row.close, exitPrice: exitRow.close, quantity: shortQty, feePaid: shortFee, rebateReceived: shortFee * 0.6, slippageCost: shortNotional * 0.000006, fundingCost: 0, status: "closed", exitReason: exit.exitReason });
  const cycle = createHedgeCycle({ cycleId: `${input.dataset.datasetVersionId}_phase20_cycle_${input.index}`, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, openTime: row.timestamp, closeTime: exitRow.timestamp, strategyVersionId: "dual_account_hedge_phase20_15m_first", hedgeIntentId: `phase20_intent_${input.dataset.symbol}_${input.index}`, longLeg, shortLeg, executionMismatchCost: 0 });
  return { cycle, noTrade: null, antiChurn, noRebateEdge, failedBreakout };
}

export function runPhase20DatasetReplay(input: { rows: OHLCVBar[]; dataset: DualAccountReplayDataset; initialVirtualBalance?: number; maxBars?: number }): Phase20DatasetReplayResult {
  const selector = selectFifteenMinuteFirst({ symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, rowCount: input.rows.length });
  const replayId = `phase20_dual_replay_${input.dataset.symbol}_${input.dataset.timeframe}_${input.dataset.datasetVersionId.slice(0, 10)}`;
  const accountAEquityCurve = [input.initialVirtualBalance ?? 100000];
  const accountBEquityCurve = [input.initialVirtualBalance ?? 100000];
  const combinedEquityCurve = [accountAEquityCurve[0]! + accountBEquityCurve[0]!];
  const hedgeCycleJournal: HedgeCycle[] = [];
  const noTradeDecisions: NoTradeDecision[] = [];
  const antiChurnDecisions: AntiChurnGateDecision[] = [];
  const noRebateEdgeDecisions: NoRebateEdgeExpansionDecision[] = [];
  const failedBreakoutDecisions: FailedBreakoutFullNoTradeDecision[] = [];
  let lastCycleIndex = -9999;
  const maxBars = Math.min(input.rows.length - selector.maxHoldBars - 1, input.maxBars ?? 1200);
  for (let index = selector.minLookbackBars; index < maxBars; index += selector.stepBars) {
    const result = maybeBuildCycle({ rows: input.rows, index, dataset: input.dataset, selector, barsSinceLastCycle: index - lastCycleIndex });
    if (result.antiChurn) antiChurnDecisions.push(result.antiChurn);
    if (result.noRebateEdge) noRebateEdgeDecisions.push(result.noRebateEdge);
    if (result.failedBreakout) failedBreakoutDecisions.push(result.failedBreakout);
    if (result.noTrade) noTradeDecisions.push(result.noTrade);
    if (!result.cycle) continue;
    lastCycleIndex = index;
    hedgeCycleJournal.push(result.cycle);
    accountAEquityCurve.push(accountAEquityCurve.at(-1)! + (result.cycle.longLeg?.netPnl ?? 0));
    accountBEquityCurve.push(accountBEquityCurve.at(-1)! + (result.cycle.shortLeg?.netPnl ?? 0));
    combinedEquityCurve.push(accountAEquityCurve.at(-1)! + accountBEquityCurve.at(-1)!);
  }
  const hedgeCycleMetrics = computeHedgeCycleMetrics(hedgeCycleJournal);
  const rebateAudit = auditDualAccountRebateDependency(hedgeCycleJournal);
  const churnRisk = evaluateChurnRisk({
    cycleCount: hedgeCycleJournal.length,
    grossTurnover: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: hedgeCycleJournal.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const profitFactorRepair = runProfitFactorRepairLab(hedgeCycleJournal);
  const lossTailReduction = runLossTailReductionLab(hedgeCycleJournal);
  const mismatchEvents: LegMismatchEvent[] = [];
  if (hedgeCycleJournal.length === 0) mismatchEvents.push({ eventId: `${replayId}_no_primary_cycles`, replayId, datasetVersionId: input.dataset.datasetVersionId, timestamp: 0, type: "hedge_break", severity: selector.role === "primary_15m" ? "medium" : "low", estimatedCost: 0, actionTaken: "observe", notes: selector.role === "primary_15m" ? "Phase20 selector found no primary HedgeCycle." : "5m dataset is diagnostic only." });
  const verdict: Phase20DatasetReplayResult["verdict"] = selector.role === "diagnostic_5m" ? "diagnostic_only"
    : hedgeCycleJournal.length === 0 ? "insufficient_data"
      : profitFactorRepair.verdict === "reject" ? "primary_warning"
        : "primary_pass";
  return {
    replayId,
    datasetVersionId: input.dataset.datasetVersionId,
    symbol: input.dataset.symbol,
    timeframe: input.dataset.timeframe,
    role: selector.role,
    hedgeCycleJournal,
    accountAEquityCurve,
    accountBEquityCurve,
    combinedEquityCurve,
    hedgeRatioSeries: hedgeCycleJournal.map((cycle) => cycle.hedgeRatio),
    netExposureSeries: hedgeCycleJournal.map((cycle) => cycle.netExposure),
    grossExposureSeries: hedgeCycleJournal.map((cycle) => cycle.grossExposure),
    mismatchEvents,
    noTradeDecisions,
    selector,
    antiChurnDecisions,
    noRebateEdgeDecisions,
    failedBreakoutDecisions,
    hedgeCycleMetrics,
    rebateAudit,
    churnRisk,
    profitFactorRepair,
    lossTailReduction,
    verdict,
    warnings: ["phase20_replay_is_research_only", ...(selector.role === "diagnostic_5m" ? ["five_minute_diagnostic_only"] : []), ...(hedgeCycleJournal.length < 8 && selector.role === "primary_15m" ? ["primary_cycle_count_low"] : [])]
  };
}

function runDataset(input: { dataset: DualAccountReplayDataset; outDir: string; accountConfig?: DualAccountConfig | undefined }): Phase20ReplayArtifact {
  const meta = JSON.parse(readFileSync(input.dataset.metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceLabel?: string };
  const imported = importOfflineMarketData(readFileSync(input.dataset.csvPath, "utf8"), { filename: input.dataset.csvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel });
  const rows = imported.rows.map((row) => ({ ...row, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe }));
  const balance = input.accountConfig?.accountA.maxVirtualNotional ?? createDefaultDualAccountConfig().accountA.maxVirtualNotional;
  const replayResult = runPhase20DatasetReplay({ rows, dataset: input.dataset, initialVirtualBalance: balance });
  const journalArtifact = saveHedgeCycleJournal({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, cycles: replayResult.hedgeCycleJournal, root: join(input.outDir, "hedge_cycle_journals") });
  const equityArtifact = saveDualAccountEquityCurves({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, accountA: replayResult.accountAEquityCurve, accountB: replayResult.accountBEquityCurve, combined: replayResult.combinedEquityCurve, root: join(input.outDir, "equity_curves") });
  const exposureArtifact = saveHedgeExposureSeries({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, hedgeRatio: replayResult.hedgeRatioSeries, netExposure: replayResult.netExposureSeries, grossExposure: replayResult.grossExposureSeries, root: join(input.outDir, "exposure_series") });
  const mismatchArtifact = saveLegMismatchEvents({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, events: replayResult.mismatchEvents, root: join(input.outDir, "mismatch_events") });
  const summaryPath = join(input.outDir, "replay_summaries", `${replayResult.replayId}_summary.json`);
  mkdirSync(dirname(summaryPath), { recursive: true });
  writeFileSync(summaryPath, `${JSON.stringify({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact }, null, 2)}\n`);
  return { replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact, summaryPath };
}

export function runPhase20ResearchPassReplay(config: { inputDir: string; outDir: string; maxDatasets?: number | undefined; failFast?: boolean | undefined; accountConfig?: DualAccountConfig | undefined }): Phase20BatchReplayResult {
  const batchReplayId = `phase20_research_pass_${Date.now()}`;
  mkdirSync(config.outDir, { recursive: true });
  const discovery = discoverDualAccountReplayDatasets(config.inputDir);
  const ready = discovery.readyDatasets.filter((dataset) => ["BTCUSDT", "ETHUSDT"].includes(dataset.symbol) && ["15m", "5m"].includes(dataset.timeframe)).slice(0, config.maxDatasets ?? 4);
  const replayResults: Phase20ReplayArtifact[] = [];
  const failureReports: Array<{ datasetId: string; reason: string }> = [];
  for (const dataset of ready) {
    try {
      replayResults.push(runDataset({ dataset, outDir: config.outDir, accountConfig: config.accountConfig }));
    } catch (error) {
      failureReports.push({ datasetId: dataset.datasetId, reason: error instanceof Error ? error.message : String(error) });
      if (config.failFast) break;
    }
  }
  const primaryCycles = replayResults.filter((result) => result.replayResult.role === "primary_15m").flatMap((result) => result.replayResult.hedgeCycleJournal);
  const diagnosticCycles = replayResults.filter((result) => result.replayResult.role === "diagnostic_5m").flatMap((result) => result.replayResult.hedgeCycleJournal);
  const allCycles = [...primaryCycles, ...diagnosticCycles];
  const allNoTrade = replayResults.flatMap((result) => result.replayResult.noTradeDecisions);
  const primaryMetrics = computeHedgeCycleMetrics(primaryCycles);
  const diagnosticMetrics = computeHedgeCycleMetrics(diagnosticCycles);
  const aggregateRebateAudit = auditDualAccountRebateDependency(primaryCycles);
  const aggregateExposureRisk = evaluateHedgeExposure({
    longNotional: primaryCycles.reduce((sum, cycle) => sum + (cycle.longLeg?.notional ?? 0), 0),
    shortNotional: primaryCycles.reduce((sum, cycle) => sum + (cycle.shortLeg?.notional ?? 0), 0),
    oneLegMissing: primaryCycles.some((cycle) => !cycle.longLeg || !cycle.shortLeg)
  });
  const noTradeAudit = writeNoTradeOpportunityAudit(buildNoTradeOpportunityAudit({ decisions: allNoTrade, selectedCount: allCycles.length, qualityImproved: primaryMetrics.hedgeCycleProfitFactorNet !== null && primaryMetrics.hedgeCycleProfitFactorNet >= 1, minSelected: 4 }), "k线数据分析/indexes/phase20_no_trade_opportunity_audit.json");
  const churnRisk = evaluateChurnRisk({
    cycleCount: primaryCycles.length,
    grossTurnover: primaryCycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: primaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: primaryCycles.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: primaryCycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: primaryCycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  mkdirSync(dirname("k线数据分析/indexes/phase20_churn_risk_report.json"), { recursive: true });
  writeFileSync("k线数据分析/indexes/phase20_churn_risk_report.json", `${JSON.stringify(churnRisk, null, 2)}\n`);
  const blockingReasons = [
    ...(primaryMetrics.verdict === "insufficient_data" ? ["no_primary_15m_hedge_cycles"] : []),
    ...(aggregateExposureRisk.exposureVerdict === "blocked" ? ["phase20_exposure_blocked"] : [])
  ];
  const result: Phase20BatchReplayResult = {
    batchReplayId,
    datasetCount: discovery.datasetCount,
    primaryExecutedCount: replayResults.filter((result) => result.replayResult.role === "primary_15m").length,
    diagnosticExecutedCount: replayResults.filter((result) => result.replayResult.role === "diagnostic_5m").length,
    failedCount: failureReports.length,
    replayResults,
    failureReports,
    primaryMetrics,
    diagnosticMetrics,
    aggregateExposureRisk,
    aggregateRebateAudit,
    noTradeAudit,
    churnRisk,
    verdict: blockingReasons.length > 0 ? "blocked" : failureReports.length > 0 ? "warning" : "pass",
    warnings: ["phase20_replay_not_live", "five_minute_is_diagnostic_only", ...discovery.warnings],
    blockingReasons
  };
  writeFileSync(join(config.outDir, `${batchReplayId}_summary.json`), `${JSON.stringify(result, null, 2)}\n`);
  writeDualAccountReplayIndex(buildDualAccountReplayIndex(config.outDir), "k线数据分析/indexes/phase20_dual_account_replay_index.json");
  return result;
}
