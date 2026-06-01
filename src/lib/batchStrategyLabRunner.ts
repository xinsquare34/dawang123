import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runRealDatasetStrategyLab, type RealDatasetStrategyLabRunResult } from "./realDatasetStrategyLabRunner.ts";
import { classifyTrialFailure, type TrialFailureReport } from "./trialFailureClassifier.ts";
import { buildUserOfflineDataCatalog, filterCatalogReadyForTrial } from "./userOfflineDataCatalog.ts";

export interface BatchStrategyLabRunConfig {
  inputDir: string;
  outputDir: string;
  strategyFamily: string;
  strategyVersionId: string;
  costScenario: string;
  maxDatasets?: number;
  symbol?: string;
  timeframe?: string;
  dryRun: boolean;
  failFast?: boolean;
}

export interface BatchStrategyLabRunResult {
  batchId: string;
  datasetCount: number;
  readyCount: number;
  executedCount: number;
  skippedCount: number;
  failedCount: number;
  runResults: RealDatasetStrategyLabRunResult[];
  skippedReasons: string[];
  failureReports: TrialFailureReport[];
  batchDossierPath: string | null;
  batchJsonPath: string | null;
  crossDatasetSummary: string;
  candidateRankingSummary: string;
  auditStatus: "PASS" | "WARNING" | "BLOCKED";
  warnings: string[];
}

function makeBatchId(): string {
  return `batch_strategy_lab_${Date.now()}`;
}

export function dryRunBatchStrategyLab(config: BatchStrategyLabRunConfig): BatchStrategyLabRunResult {
  const catalog = buildUserOfflineDataCatalog(config.inputDir);
  const ready = filterCatalogReadyForTrial(catalog)
    .filter((dataset) => !config.symbol || dataset.symbol === config.symbol)
    .filter((dataset) => !config.timeframe || dataset.timeframe === config.timeframe);
  return {
    batchId: makeBatchId(),
    datasetCount: catalog.candidateCount,
    readyCount: ready.length,
    executedCount: 0,
    skippedCount: catalog.candidateCount,
    failedCount: 0,
    runResults: [],
    skippedReasons: catalog.datasets.filter((dataset) => !dataset.readyForTrial).map((dataset) => `${dataset.datasetKey}:${dataset.blockingReasons.join(",") || dataset.readinessVerdict}`),
    failureReports: [],
    batchDossierPath: null,
    batchJsonPath: null,
    crossDatasetSummary: ready.length === 0 ? "no_ready_user_offline_data" : `ready=${ready.length}`,
    candidateRankingSummary: "not_run_dry_run",
    auditStatus: "WARNING",
    warnings: ready.length === 0 ? ["no_ready_user_offline_data"] : ["dry_run_only"]
  };
}

export function runBatchStrategyLab(config: BatchStrategyLabRunConfig): BatchStrategyLabRunResult {
  if (config.dryRun) return dryRunBatchStrategyLab(config);
  const catalog = buildUserOfflineDataCatalog(config.inputDir, join(config.outputDir, "user_offline_catalog.json"));
  const ready = filterCatalogReadyForTrial(catalog)
    .filter((dataset) => !config.symbol || dataset.symbol === config.symbol)
    .filter((dataset) => !config.timeframe || dataset.timeframe === config.timeframe)
    .slice(0, config.maxDatasets ?? Number.POSITIVE_INFINITY);
  const batchId = makeBatchId();
  const runResults: RealDatasetStrategyLabRunResult[] = [];
  const failureReports: TrialFailureReport[] = [];
  for (const dataset of ready) {
    try {
      runResults.push(runRealDatasetStrategyLab({
        csvPath: dataset.csvPath,
        metaPath: dataset.metaPath,
        strategyFamily: config.strategyFamily,
        strategyVersionId: config.strategyVersionId,
        outputDir: join(config.outputDir, batchId, dataset.datasetKey.replace(/[^a-zA-Z0-9_-]/g, "_")),
        costScenario: config.costScenario
      }));
    } catch (error) {
      failureReports.push(classifyTrialFailure({ errorText: error instanceof Error ? error.message : String(error) }));
      if (config.failFast) break;
    }
  }
  const skippedReasons = catalog.datasets.filter((dataset) => !dataset.readyForTrial).map((dataset) => `${dataset.datasetKey}:${dataset.blockingReasons.join(",") || dataset.readinessVerdict}`);
  const auditStatus: BatchStrategyLabRunResult["auditStatus"] = failureReports.some((failure) => failure.blocking) ? "BLOCKED" : runResults.length === 0 || skippedReasons.length > 0 || failureReports.length > 0 ? "WARNING" : "PASS";
  const result: BatchStrategyLabRunResult = {
    batchId,
    datasetCount: catalog.candidateCount,
    readyCount: ready.length,
    executedCount: runResults.length,
    skippedCount: catalog.candidateCount - ready.length,
    failedCount: failureReports.length,
    runResults,
    skippedReasons,
    failureReports,
    batchDossierPath: null,
    batchJsonPath: null,
    crossDatasetSummary: `executed=${runResults.length}; ready=${ready.length}`,
    candidateRankingSummary: `rankings=${runResults.filter((run) => run.strategyLabPipelineResult?.candidateRankingResult.length).length}`,
    auditStatus,
    warnings: [...(ready.length === 0 ? ["no_ready_user_offline_data"] : []), ...skippedReasons]
  };
  mkdirSync(config.outputDir, { recursive: true });
  const markdown = [
    "# Hermes Batch Strategy Lab Summary",
    "",
    "Research / Backtest / Paper / Testnet-ready / No Live Execution",
    "",
    `- batchId: ${batchId}`,
    `- executedCount: ${result.executedCount}`,
    `- skippedCount: ${result.skippedCount}`,
    `- failedCount: ${result.failedCount}`,
    `- auditStatus: ${result.auditStatus}`,
    "",
    "No live execution authorization."
  ].join("\n");
  const batchDossierPath = join(config.outputDir, `${batchId}_strategy_lab_batch.md`);
  const batchJsonPath = join(config.outputDir, `${batchId}_strategy_lab_batch.json`);
  writeFileSync(batchDossierPath, markdown);
  writeFileSync(batchJsonPath, `${JSON.stringify(result, null, 2)}\n`);
  return { ...result, batchDossierPath, batchJsonPath };
}

export function summarizeBatchStrategyLab(result: BatchStrategyLabRunResult): string {
  return `executed=${result.executedCount}; skipped=${result.skippedCount}; failed=${result.failedCount}; status=${result.auditStatus}`;
}
