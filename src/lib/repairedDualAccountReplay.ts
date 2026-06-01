import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { OHLCVBar } from "./types.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { createDefaultDualAccountConfig, type DualAccountConfig } from "./dualAccountModel.ts";
import { createHedgeCycle, createHedgeLeg, type HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { evaluateHedgeExposure, type HedgeExposureRiskReport } from "./hedgeExposureRisk.ts";
import { evaluateCostPositiveHedge } from "./costPositiveHedgeFilter.ts";
import { scoreFailedBreakoutRisk } from "./failedBreakoutHedgeDefenseV2.ts";
import { evaluateRetestHedgeEntry } from "./retestHedgeEntry.ts";
import { generateRepairedHedgeIntent } from "./hedgeIntentRepairV2.ts";
import { evaluateHedgeCycleExitRepair } from "./hedgeCycleExitRepair.ts";
import { evaluateLegMismatchDefense } from "./legMismatchDefense.ts";
import { saveHedgeCycleJournal, type HedgeCycleJournalArtifact } from "./hedgeCycleJournalStore.ts";
import { saveDualAccountEquityCurves, type DualAccountEquityCurveArtifact } from "./dualAccountEquityCurveStore.ts";
import { saveHedgeExposureSeries, type HedgeExposureSeriesArtifact } from "./hedgeExposureSeriesStore.ts";
import { saveLegMismatchEvents, type LegMismatchEventArtifact, type LegMismatchEvent } from "./legMismatchEventStore.ts";
import { buildDualAccountReplayIndex, writeDualAccountReplayIndex } from "./dualAccountReplayIndex.ts";

export interface RepairedDualAccountReplayResult {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  candidateSet: string;
  accountAEquityCurve: number[];
  accountBEquityCurve: number[];
  combinedEquityCurve: number[];
  hedgeCycleJournal: HedgeCycle[];
  hedgeRatioSeries: number[];
  netExposureSeries: number[];
  grossExposureSeries: number[];
  mismatchEvents: LegMismatchEvent[];
  filteredCycleCount: number;
  blockedIntentCount: number;
  hedgeCycleMetrics: HedgeCycleMetrics;
  dualAccountRebateAudit: DualAccountRebateAudit;
  combinedDrawdown: number;
  verdict: "pass" | "warning" | "blocked" | "insufficient_data";
  warnings: string[];
}

export interface RepairedDualAccountReplayArtifact {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  replayResult: RepairedDualAccountReplayResult;
  journalArtifact: HedgeCycleJournalArtifact;
  equityArtifact: DualAccountEquityCurveArtifact;
  exposureArtifact: HedgeExposureSeriesArtifact;
  mismatchArtifact: LegMismatchEventArtifact;
  summaryPath: string;
  warnings: string[];
}

export interface RepairedDualAccountBatchReplayResult {
  batchReplayId: string;
  datasetCount: number;
  executedCount: number;
  skippedCount: number;
  failedCount: number;
  replayResults: RepairedDualAccountReplayArtifact[];
  failureReports: Array<{ datasetId: string; reason: string }>;
  aggregateHedgeCycleMetrics: HedgeCycleMetrics;
  aggregateExposureRisk: HedgeExposureRiskReport;
  aggregateRebateAudit: DualAccountRebateAudit;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
  blockingReasons: string[];
}

function maxDrawdown(curve: number[]): number {
  let peak = curve[0] ?? 0;
  let drawdown = 0;
  for (const value of curve) {
    peak = Math.max(peak, value);
    drawdown = Math.max(drawdown, peak - value);
  }
  return drawdown;
}

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function chooseExitIndex(rows: OHLCVBar[], entryIndex: number, direction: "long" | "short"): number {
  const entry = rows[entryIndex]!;
  const maxIndex = Math.min(rows.length - 1, entryIndex + 6);
  for (let index = entryIndex + 1; index <= maxIndex; index += 1) {
    const row = rows[index]!;
    const move = direction === "long" ? (row.close - entry.close) / entry.close : (entry.close - row.close) / entry.close;
    if (move >= 0.003 || move <= -0.0015) return index;
  }
  return maxIndex;
}

function makeRepairedCycle(rows: OHLCVBar[], index: number, dataset: DualAccountReplayDataset, candidateSet: string): { cycle: HedgeCycle | null; blocked: boolean; filtered: boolean } {
  const entry = rows[index];
  if (!entry || index < 6) return { cycle: null, blocked: false, filtered: true };
  const prev = rows.slice(Math.max(0, index - 6), index);
  const recentReturn = prev.length < 3 ? 0 : (entry.close - prev[0]!.close) / prev[0]!.close;
  const direction: "long" | "short" = recentReturn >= 0 ? "long" : "short";
  const expectedCycleMovePct = Math.abs(recentReturn) * 0.18;
  const costFilter = evaluateCostPositiveHedge({ expectedCycleMovePct, totalFeePct: 0.00032, expectedSlippagePct: 0.00008, executionMismatchBufferPct: 0.00003, rebateRate: 0.6, requiredEdgeMultiplier: candidateSet === "combined_repair_v1" ? 1.15 : 1.2 });
  const range = Math.max(1e-9, entry.high - entry.low);
  const wickRatio = direction === "long" ? (entry.high - Math.max(entry.open, entry.close)) / range : (Math.min(entry.open, entry.close) - entry.low) / range;
  const volumeMean = mean(prev.map((row) => row.volume));
  const failedBreakoutRisk = scoreFailedBreakoutRisk({
    wickRatio,
    closeBackInsideRange: wickRatio > 0.55,
    volumeContinuationRatio: volumeMean === 0 ? 1 : entry.volume / volumeMean,
    retestHeld: Math.abs(recentReturn) > 0.0012 && wickRatio < 0.5,
    atrSpikeRatio: range / Math.max(1e-9, mean(prev.map((row) => row.high - row.low)) || range),
    spreadProxyPct: range / entry.close * 0.1,
    crossSymbolConfirmed: true,
    hedgeMismatchRisk: "low"
  });
  const targetHedgeRatio = direction === "long" ? 0.88 : 1.12;
  const retest = evaluateRetestHedgeEntry({
    breakoutDetected: Math.abs(recentReturn) > 0.001,
    retestObserved: true,
    retestHeld: failedBreakoutRisk.verdict === "allow" || failedBreakoutRisk.verdict === "reduce_trend_leg",
    volumeContinuationRatio: volumeMean === 0 ? 1 : entry.volume / volumeMean,
    hedgeRatio: targetHedgeRatio,
    expectedEdgePct: expectedCycleMovePct,
    costBufferPct: costFilter.noRebateCostPct
  });
  const intent = generateRepairedHedgeIntent({
    timestamp: entry.timestamp,
    symbol: dataset.symbol,
    timeframe: dataset.timeframe,
    failedBreakoutRisk,
    costFilter,
    targetHedgeRatio,
    executionMismatchRisk: "low",
    expectedCycleEdge: expectedCycleMovePct,
    expectedCombinedCost: costFilter.noRebateCostPct
  });
  if (intent.verdict === "blocked" || retest.decision === "blocked" || retest.decision === "wait" || costFilter.verdict === "blocked" || costFilter.verdict === "rebate_dependent") {
    return { cycle: null, blocked: intent.verdict === "blocked", filtered: true };
  }
  const exitIndex = chooseExitIndex(rows, index, direction);
  const exit = rows[exitIndex]!;
  const longQty = direction === "long" ? 1 : 0.88;
  const shortQty = direction === "long" ? 0.88 : 1;
  const longNotional = entry.close * longQty;
  const shortNotional = entry.close * shortQty;
  const longFee = longNotional * 0.00016;
  const shortFee = shortNotional * 0.00016;
  const longLeg = createHedgeLeg({ legId: `repaired_long_${index}`, accountId: "virtual_account_a", side: "long", entryTime: entry.timestamp, exitTime: exit.timestamp, entryPrice: entry.close, exitPrice: exit.close, quantity: longQty, feePaid: longFee, rebateReceived: longFee * 0.6, slippageCost: longNotional * 0.00003, fundingCost: 0, status: "closed", exitReason: "repaired_retest_cost_positive" });
  const shortLeg = createHedgeLeg({ legId: `repaired_short_${index}`, accountId: "virtual_account_b", side: "short", entryTime: entry.timestamp, exitTime: exit.timestamp, entryPrice: entry.close, exitPrice: exit.close, quantity: shortQty, feePaid: shortFee, rebateReceived: shortFee * 0.6, slippageCost: shortNotional * 0.00003, fundingCost: 0, status: "closed", exitReason: failedBreakoutRisk.verdict === "reduce_trend_leg" ? "failed_breakout_defense_reduced_trend_leg" : "repaired_retest_cost_positive" });
  const cycle = createHedgeCycle({ cycleId: `${dataset.datasetVersionId}_repaired_cycle_${index}`, symbol: dataset.symbol, timeframe: dataset.timeframe, openTime: entry.timestamp, closeTime: exit.timestamp, strategyVersionId: "dual_account_hedge_repair_v1", hedgeIntentId: intent.hedgeIntentId, longLeg, shortLeg, executionMismatchCost: 0 });
  const exitRepair = evaluateHedgeCycleExitRepair({ cycle, failedBreakoutRiskScore: failedBreakoutRisk.totalRiskScore });
  return exitRepair.action === "blocked" ? { cycle: null, blocked: true, filtered: true } : { cycle, blocked: false, filtered: false };
}

export function runRepairedDualAccountReplayToEnd(input: { rows: OHLCVBar[]; dataset: DualAccountReplayDataset; candidateSet?: string | undefined; initialVirtualBalance?: number | undefined; maxCycles?: number | undefined }): RepairedDualAccountReplayResult {
  const candidateSet = input.candidateSet ?? "combined_repair_v1";
  const accountAEquityCurve = [input.initialVirtualBalance ?? 100000];
  const accountBEquityCurve = [input.initialVirtualBalance ?? 100000];
  const combinedEquityCurve = [accountAEquityCurve[0]! + accountBEquityCurve[0]!];
  const hedgeCycleJournal: HedgeCycle[] = [];
  const mismatchEvents: LegMismatchEvent[] = [];
  let filteredCycleCount = 0;
  let blockedIntentCount = 0;
  const maxSteps = Math.min(input.rows.length - 2, input.maxCycles ?? 500);
  for (let index = 6; index < maxSteps; index += 3) {
    const result = makeRepairedCycle(input.rows, index, input.dataset, candidateSet);
    if (result.filtered) filteredCycleCount += 1;
    if (result.blocked) blockedIntentCount += 1;
    if (!result.cycle) continue;
    const defense = evaluateLegMismatchDefense({ mismatchType: "none", mismatchBars: 0, estimatedMismatchCost: result.cycle.executionMismatchCost, expectedCycleEdge: Math.abs(result.cycle.hedgeCycleGrossPnl) });
    if (defense.verdict === "blocked") {
      blockedIntentCount += 1;
      continue;
    }
    hedgeCycleJournal.push(result.cycle);
    const prevA = accountAEquityCurve.at(-1)!;
    const prevB = accountBEquityCurve.at(-1)!;
    accountAEquityCurve.push(prevA + (result.cycle.longLeg?.netPnl ?? 0));
    accountBEquityCurve.push(prevB + (result.cycle.shortLeg?.netPnl ?? 0));
    combinedEquityCurve.push(accountAEquityCurve.at(-1)! + accountBEquityCurve.at(-1)!);
  }
  if (hedgeCycleJournal.length === 0) {
    mismatchEvents.push({ eventId: `repaired_no_cycles_${input.dataset.datasetVersionId}`, replayId: `repaired_dual_replay_${input.dataset.symbol}_${input.dataset.timeframe}_${input.dataset.datasetVersionId.slice(0, 10)}`, datasetVersionId: input.dataset.datasetVersionId, timestamp: 0, type: "hedge_break", severity: "high", estimatedCost: 0, actionTaken: "blocked", notes: "Repair filters removed all cycles." });
  }
  const hedgeCycleMetrics = computeHedgeCycleMetrics(hedgeCycleJournal);
  const dualAccountRebateAudit = auditDualAccountRebateDependency(hedgeCycleJournal);
  return {
    replayId: `repaired_dual_replay_${input.dataset.symbol}_${input.dataset.timeframe}_${input.dataset.datasetVersionId.slice(0, 10)}`,
    datasetVersionId: input.dataset.datasetVersionId,
    symbol: input.dataset.symbol,
    timeframe: input.dataset.timeframe,
    candidateSet,
    accountAEquityCurve,
    accountBEquityCurve,
    combinedEquityCurve,
    hedgeCycleJournal,
    hedgeRatioSeries: hedgeCycleJournal.map((cycle) => cycle.hedgeRatio),
    netExposureSeries: hedgeCycleJournal.map((cycle) => cycle.netExposure),
    grossExposureSeries: hedgeCycleJournal.map((cycle) => cycle.grossExposure),
    mismatchEvents,
    filteredCycleCount,
    blockedIntentCount,
    hedgeCycleMetrics,
    dualAccountRebateAudit,
    combinedDrawdown: maxDrawdown(combinedEquityCurve),
    verdict: hedgeCycleJournal.length === 0 ? "insufficient_data" : dualAccountRebateAudit.verdict === "reject" ? "warning" : "pass",
    warnings: ["repaired_replay_is_research_only", ...(hedgeCycleJournal.length < 25 ? ["low_repaired_cycle_count"] : [])]
  };
}

function runRepairedSingleDataset(input: { dataset: DualAccountReplayDataset; outDir: string; candidateSet: string; accountConfig?: DualAccountConfig | undefined; maxCycles?: number | undefined }): RepairedDualAccountReplayArtifact {
  const meta = JSON.parse(readFileSync(input.dataset.metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceLabel?: string };
  const imported = importOfflineMarketData(readFileSync(input.dataset.csvPath, "utf8"), { filename: input.dataset.csvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel });
  const rows = imported.rows.map((row) => ({ ...row, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe }));
  const balance = input.accountConfig?.accountA.maxVirtualNotional ?? createDefaultDualAccountConfig().accountA.maxVirtualNotional;
  const replayResult = runRepairedDualAccountReplayToEnd({ rows, dataset: input.dataset, candidateSet: input.candidateSet, initialVirtualBalance: balance, maxCycles: input.maxCycles });
  const journalArtifact = saveHedgeCycleJournal({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, cycles: replayResult.hedgeCycleJournal, root: join(input.outDir, "hedge_cycle_journals") });
  const equityArtifact = saveDualAccountEquityCurves({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, accountA: replayResult.accountAEquityCurve, accountB: replayResult.accountBEquityCurve, combined: replayResult.combinedEquityCurve, root: join(input.outDir, "equity_curves") });
  const exposureArtifact = saveHedgeExposureSeries({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, hedgeRatio: replayResult.hedgeRatioSeries, netExposure: replayResult.netExposureSeries, grossExposure: replayResult.grossExposureSeries, root: join(input.outDir, "exposure_series") });
  const mismatchArtifact = saveLegMismatchEvents({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, events: replayResult.mismatchEvents, root: join(input.outDir, "mismatch_events") });
  const summaryPath = join(input.outDir, "replay_summaries", `${replayResult.replayId}_summary.json`);
  mkdirSync(dirname(summaryPath), { recursive: true });
  const summary = { replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact };
  writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
  return { replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact, summaryPath, warnings: replayResult.warnings };
}

export function runRepairedDualAccountBatchReplay(config: { inputDir: string; outDir: string; candidateSet?: string | undefined; maxDatasets?: number | undefined; failFast?: boolean | undefined; accountConfig?: DualAccountConfig | undefined }): RepairedDualAccountBatchReplayResult {
  const batchReplayId = `repaired_dual_batch_${Date.now()}`;
  mkdirSync(config.outDir, { recursive: true });
  const discovery = discoverDualAccountReplayDatasets(config.inputDir);
  const ready = discovery.readyDatasets.slice(0, config.maxDatasets ?? discovery.readyDatasets.length);
  const replayResults: RepairedDualAccountReplayArtifact[] = [];
  const failureReports: Array<{ datasetId: string; reason: string }> = [];
  for (const dataset of ready) {
    try {
      replayResults.push(runRepairedSingleDataset({ dataset, outDir: config.outDir, candidateSet: config.candidateSet ?? "combined_repair_v1", accountConfig: config.accountConfig }));
    } catch (error) {
      failureReports.push({ datasetId: dataset.datasetId, reason: error instanceof Error ? error.message : String(error) });
      if (config.failFast) break;
    }
  }
  const cycles = replayResults.flatMap((result) => result.replayResult.hedgeCycleJournal);
  const aggregateHedgeCycleMetrics = computeHedgeCycleMetrics(cycles);
  const aggregateRebateAudit = auditDualAccountRebateDependency(cycles);
  const aggregateExposureRisk = evaluateHedgeExposure({
    longNotional: cycles.reduce((sum, cycle) => sum + (cycle.longLeg?.notional ?? 0), 0),
    shortNotional: cycles.reduce((sum, cycle) => sum + (cycle.shortLeg?.notional ?? 0), 0),
    oneLegMissing: cycles.some((cycle) => !cycle.longLeg || !cycle.shortLeg)
  });
  const blockingReasons = [
    ...(aggregateHedgeCycleMetrics.verdict === "insufficient_data" ? ["no_repaired_hedge_cycles"] : []),
    ...(aggregateExposureRisk.exposureVerdict === "blocked" ? ["repaired_exposure_blocked"] : [])
  ];
  const result: RepairedDualAccountBatchReplayResult = {
    batchReplayId,
    datasetCount: discovery.datasetCount,
    executedCount: replayResults.length,
    skippedCount: discovery.datasetCount - ready.length,
    failedCount: failureReports.length,
    replayResults,
    failureReports,
    aggregateHedgeCycleMetrics,
    aggregateExposureRisk,
    aggregateRebateAudit,
    verdict: blockingReasons.length > 0 ? "blocked" : failureReports.length > 0 ? "warning" : "pass",
    warnings: ["repaired_replay_not_live", ...discovery.warnings],
    blockingReasons
  };
  const summaryPath = join(config.outDir, `${batchReplayId}_summary.json`);
  writeFileSync(summaryPath, `${JSON.stringify(result, null, 2)}\n`);
  writeDualAccountReplayIndex(buildDualAccountReplayIndex(config.outDir), join("k线数据分析", "indexes", "repaired_dual_account_replay_index.json"));
  return result;
}

export function repairedReplayHasArtifacts(root = "k线数据分析/dual_account_replays_repaired"): boolean {
  return existsSync(join(root, "replay_summaries"));
}
