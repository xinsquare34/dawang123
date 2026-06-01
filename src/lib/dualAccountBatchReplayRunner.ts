import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { createDefaultDualAccountConfig, type DualAccountConfig } from "./dualAccountModel.ts";
import { runDualAccountReplayToEnd, type DualAccountPaperReplayResult } from "./dualAccountPaperReplay.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { evaluateHedgeExposure, type HedgeExposureRiskReport } from "./hedgeExposureRisk.ts";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { saveHedgeCycleJournal, type HedgeCycleJournalArtifact } from "./hedgeCycleJournalStore.ts";
import { saveDualAccountEquityCurves, type DualAccountEquityCurveArtifact } from "./dualAccountEquityCurveStore.ts";
import { saveHedgeExposureSeries, type HedgeExposureSeriesArtifact } from "./hedgeExposureSeriesStore.ts";
import { saveLegMismatchEvents, type LegMismatchEvent, type LegMismatchEventArtifact } from "./legMismatchEventStore.ts";
import { buildDualAccountReplayIndex, writeDualAccountReplayIndex } from "./dualAccountReplayIndex.ts";

export interface DualAccountBatchReplayConfig {
  inputDir: string;
  outDir: string;
  strategyFamily: string;
  strategyVersion: string;
  maxDatasets?: number | undefined;
  failFast?: boolean | undefined;
  costScenario?: string | undefined;
  rebateRate?: number | undefined;
  accountConfig?: DualAccountConfig | undefined;
}

export interface DualAccountReplayRunArtifact {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  replayResult: DualAccountPaperReplayResult;
  journalArtifact: HedgeCycleJournalArtifact;
  equityArtifact: DualAccountEquityCurveArtifact;
  exposureArtifact: HedgeExposureSeriesArtifact;
  mismatchArtifact: LegMismatchEventArtifact;
  summaryPath: string;
  warnings: string[];
}

export interface DualAccountBatchReplayResult {
  batchReplayId: string;
  datasetCount: number;
  executedCount: number;
  skippedCount: number;
  failedCount: number;
  replayResults: DualAccountReplayRunArtifact[];
  failureReports: Array<{ datasetId: string; reason: string }>;
  aggregateHedgeCycleMetrics: HedgeCycleMetrics;
  aggregateExposureRisk: HedgeExposureRiskReport;
  aggregateRebateAudit: DualAccountRebateAudit;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
  blockingReasons: string[];
}

function mismatchEventsFor(replayId: string, datasetVersionId: string, result: DualAccountPaperReplayResult): LegMismatchEvent[] {
  if (result.hedgeCycleJournal.length === 0) {
    return [{ eventId: `${replayId}_no_cycles`, replayId, datasetVersionId, timestamp: 0, type: "hedge_break", severity: "high", estimatedCost: 0, actionTaken: "blocked", notes: "No HedgeCycle was created in replay." }];
  }
  return result.hedgeCycleJournal
    .filter((cycle) => cycle.netExposurePct > 0.2)
    .slice(0, 10)
    .map((cycle, index) => ({ eventId: `${replayId}_exposure_${index}`, replayId, datasetVersionId, timestamp: cycle.openTime, type: "partial_mismatch" as const, severity: cycle.netExposurePct > 0.35 ? "high" as const : "medium" as const, estimatedCost: cycle.executionMismatchCost, actionTaken: cycle.netExposurePct > 0.35 ? "blocked" as const : "rebalance_simulated" as const, notes: "Net exposure exceeded research threshold." }));
}

export function runSingleDualAccountReplayDataset(input: { dataset: DualAccountReplayDataset; outDir: string; strategyVersion: string; accountConfig?: DualAccountConfig | undefined; maxCycles?: number | undefined }): DualAccountReplayRunArtifact {
  const meta = JSON.parse(readFileSync(input.dataset.metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceLabel?: string };
  const imported = importOfflineMarketData(readFileSync(input.dataset.csvPath, "utf8"), { filename: input.dataset.csvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel });
  const rows = imported.rows.map((row) => ({ ...row, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe }));
  const replayId = `dual_replay_${input.dataset.symbol}_${input.dataset.timeframe}_${input.dataset.datasetVersionId.slice(0, 10)}`;
  const replayResult = runDualAccountReplayToEnd({ rows, datasetVersionId: input.dataset.datasetVersionId, initialVirtualBalance: input.accountConfig?.accountA.maxVirtualNotional ?? createDefaultDualAccountConfig().accountA.maxVirtualNotional, maxCycles: input.maxCycles ?? Math.min(500, rows.length - 1) });
  const journalArtifact = saveHedgeCycleJournal({ replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, cycles: replayResult.hedgeCycleJournal, root: join(input.outDir, "hedge_cycle_journals") });
  const equityArtifact = saveDualAccountEquityCurves({ replayId, datasetVersionId: input.dataset.datasetVersionId, accountA: replayResult.accountAEquityCurve, accountB: replayResult.accountBEquityCurve, combined: replayResult.combinedEquityCurve, root: join(input.outDir, "equity_curves") });
  const exposureArtifact = saveHedgeExposureSeries({ replayId, datasetVersionId: input.dataset.datasetVersionId, hedgeRatio: replayResult.hedgeRatioSeries, netExposure: replayResult.netExposureSeries, grossExposure: replayResult.grossExposureSeries, root: join(input.outDir, "exposure_series") });
  const mismatchArtifact = saveLegMismatchEvents({ replayId, datasetVersionId: input.dataset.datasetVersionId, events: mismatchEventsFor(replayId, input.dataset.datasetVersionId, replayResult), root: join(input.outDir, "mismatch_events") });
  const summaryPath = join(input.outDir, "replay_summaries", `${replayId}_summary.json`);
  const summary = { replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact };
  mkdirSync(dirname(summaryPath), { recursive: true });
  writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
  return { replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact, summaryPath, warnings: [...input.dataset.warnings] };
}

export function runDualAccountBatchReplay(config: DualAccountBatchReplayConfig): DualAccountBatchReplayResult {
  const batchReplayId = `dual_batch_${Date.now()}`;
  mkdirSync(config.outDir, { recursive: true });
  const discovery = discoverDualAccountReplayDatasets(config.inputDir);
  const ready = discovery.readyDatasets.slice(0, config.maxDatasets ?? discovery.readyDatasets.length);
  const replayResults: DualAccountReplayRunArtifact[] = [];
  const failureReports: Array<{ datasetId: string; reason: string }> = [];
  for (const dataset of ready) {
    try {
      replayResults.push(runSingleDualAccountReplayDataset({ dataset, outDir: config.outDir, strategyVersion: config.strategyVersion, accountConfig: config.accountConfig }));
    } catch (error) {
      failureReports.push({ datasetId: dataset.datasetId, reason: error instanceof Error ? error.message : String(error) });
      if (config.failFast) break;
    }
  }
  const cycles = replayResults.flatMap((result) => result.replayResult.hedgeCycleJournal);
  const aggregateHedgeCycleMetrics = computeHedgeCycleMetrics(cycles);
  const aggregateRebateAudit = auditDualAccountRebateDependency(cycles);
  const longNotional = cycles.reduce((sum, cycle) => sum + (cycle.longLeg?.notional ?? 0), 0);
  const shortNotional = cycles.reduce((sum, cycle) => sum + (cycle.shortLeg?.notional ?? 0), 0);
  const aggregateExposureRisk = evaluateHedgeExposure({ longNotional, shortNotional, oneLegMissing: cycles.some((cycle) => !cycle.longLeg || !cycle.shortLeg) });
  const skippedCount = discovery.datasetCount - ready.length;
  const blockingReasons = [
    ...(aggregateHedgeCycleMetrics.verdict === "insufficient_data" ? ["no_hedge_cycles"] : []),
    ...(aggregateExposureRisk.exposureVerdict === "blocked" ? ["aggregate_exposure_blocked"] : []),
    ...(aggregateRebateAudit.verdict === "reject" ? ["aggregate_rebate_dependency_reject"] : [])
  ];
  const result: DualAccountBatchReplayResult = {
    batchReplayId,
    datasetCount: discovery.datasetCount,
    executedCount: replayResults.length,
    skippedCount,
    failedCount: failureReports.length,
    replayResults,
    failureReports,
    aggregateHedgeCycleMetrics,
    aggregateExposureRisk,
    aggregateRebateAudit,
    verdict: blockingReasons.length > 0 ? "blocked" : failureReports.length > 0 ? "warning" : "pass",
    warnings: [...discovery.warnings, ...(skippedCount > 0 ? [`skipped_datasets:${skippedCount}`] : [])],
    blockingReasons
  };
  const path = join(config.outDir, `${batchReplayId}_summary.json`);
  writeFileSync(path, `${JSON.stringify(result, null, 2)}\n`);
  writeDualAccountReplayIndex(buildDualAccountReplayIndex(config.outDir), join("k线数据分析", "indexes", "dual_account_replay_index.json"));
  return result;
}

export function dryRunDualAccountBatchReplay(config: Pick<DualAccountBatchReplayConfig, "inputDir" | "maxDatasets">): Pick<DualAccountBatchReplayResult, "datasetCount" | "executedCount" | "skippedCount" | "warnings"> {
  const discovery = discoverDualAccountReplayDatasets(config.inputDir);
  const count = Math.min(discovery.readyDatasets.length, config.maxDatasets ?? discovery.readyDatasets.length);
  return { datasetCount: discovery.datasetCount, executedCount: count, skippedCount: discovery.datasetCount - count, warnings: discovery.warnings };
}

export function summarizeDualAccountBatchReplay(result: DualAccountBatchReplayResult): string {
  return `${result.batchReplayId}: executed=${result.executedCount}; failed=${result.failedCount}; cycles=${result.aggregateHedgeCycleMetrics.hedgeCycleCount}; verdict=${result.verdict}`;
}
