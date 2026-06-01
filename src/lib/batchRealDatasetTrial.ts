import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildArtifactManifestIndex } from "./artifactManifest.ts";
import { computeArtifactHash } from "./artifactStore.ts";
import { runFirstRealDatasetTrial, type FirstRealDatasetTrialConfig, type FirstRealDatasetTrialResult } from "./firstRealDatasetTrial.ts";
import { classifyTrialFailure, type TrialFailureReport } from "./trialFailureClassifier.ts";
import { buildUserOfflineDataCatalog, filterCatalogReadyForTrial } from "./userOfflineDataCatalog.ts";
import { validateSafetyBoundary } from "./safety.ts";

export interface BatchRealDatasetTrialConfig {
  inputDir: string;
  outputDir: string;
  strategyName: string;
  strategyVersionId: string;
  parameterSet: Record<string, number>;
  costScenario: string;
  maxDatasets?: number;
  dryRun: boolean;
}

export interface BatchRealDatasetTrialResult {
  batchId: string;
  startedAt: string;
  completedAt: string;
  datasetCount: number;
  executedCount: number;
  skippedCount: number;
  failedCount: number;
  trialResults: FirstRealDatasetTrialResult[];
  skippedReasons: string[];
  failures: TrialFailureReport[];
  batchDossierPath: string | null;
  batchJsonPath: string | null;
  auditStatus: "PASS" | "WARNING" | "BLOCKED";
}

function batchId(): string {
  return `batch_real_${Date.now()}`;
}

function writeBatchSummary(result: BatchRealDatasetTrialResult, outputDir: string): { markdownPath: string; jsonPath: string } {
  mkdirSync(outputDir, { recursive: true });
  const markdown = [
    "# Hermes Batch Real Offline Dataset Trial Summary",
    "",
    "Research / Backtest / Paper / Testnet-ready / No Live Execution",
    "",
    `- batchId: ${result.batchId}`,
    `- datasetCount: ${result.datasetCount}`,
    `- executedCount: ${result.executedCount}`,
    `- skippedCount: ${result.skippedCount}`,
    `- failedCount: ${result.failedCount}`,
    `- auditStatus: ${result.auditStatus}`,
    "",
    "## Trial Results",
    ...result.trialResults.map((trial) => `- ${trial.datasetManifest.datasetId}: ${trial.verdict} ${trial.promotionDecision.grantedLevel}`),
    "",
    "## Failures",
    ...result.failures.map((failure) => `- ${failure.category}: ${failure.message}`),
    "",
    "Historical offline research only. No live execution authorization."
  ].join("\n");
  const markdownPath = join(outputDir, `${result.batchId}_batch_real_offline_summary.md`);
  const jsonPath = join(outputDir, `${result.batchId}_batch_real_offline_summary.json`);
  writeFileSync(markdownPath, markdown);
  writeFileSync(jsonPath, `${JSON.stringify({ ...result, trialResults: result.trialResults.map((trial) => ({ datasetId: trial.datasetManifest.datasetId, verdict: trial.verdict, promotionDecision: trial.promotionDecision })) }, null, 2)}\n`);
  return { markdownPath, jsonPath };
}

export function dryRunBatchRealDatasetTrials(config: BatchRealDatasetTrialConfig): BatchRealDatasetTrialResult {
  const startedAt = new Date().toISOString();
  const catalog = buildUserOfflineDataCatalog(config.inputDir);
  const ready = filterCatalogReadyForTrial(catalog).slice(0, config.maxDatasets ?? Number.POSITIVE_INFINITY);
  const skippedReasons = catalog.datasets.filter((dataset) => !dataset.readyForTrial).map((dataset) => `${dataset.datasetKey}:${dataset.blockingReasons.join(",") || dataset.readinessVerdict}`);
  return {
    batchId: batchId(),
    startedAt,
    completedAt: new Date().toISOString(),
    datasetCount: catalog.candidateCount,
    executedCount: 0,
    skippedCount: catalog.candidateCount - ready.length,
    failedCount: 0,
    trialResults: [],
    skippedReasons,
    failures: [],
    batchDossierPath: null,
    batchJsonPath: null,
    auditStatus: ready.length > 0 ? "WARNING" : "WARNING"
  };
}

export function runBatchRealDatasetTrials(config: BatchRealDatasetTrialConfig): BatchRealDatasetTrialResult {
  if (config.dryRun) return dryRunBatchRealDatasetTrials(config);
  const safety = validateSafetyBoundary();
  const startedAt = new Date().toISOString();
  const batch = batchId();
  const catalog = buildUserOfflineDataCatalog(config.inputDir, join(config.outputDir, "user_offline_catalog.json"));
  const ready = filterCatalogReadyForTrial(catalog).slice(0, config.maxDatasets ?? Number.POSITIVE_INFINITY);
  const skippedReasons = catalog.datasets.filter((dataset) => !dataset.readyForTrial).map((dataset) => `${dataset.datasetKey}:${dataset.blockingReasons.join(",") || dataset.readinessVerdict}`);
  const trialResults: FirstRealDatasetTrialResult[] = [];
  const failures: TrialFailureReport[] = [];
  for (const dataset of ready) {
    try {
      const trialConfig: FirstRealDatasetTrialConfig = {
        csvPath: dataset.csvPath,
        metadataPath: dataset.metaPath,
        strategyVersionId: config.strategyVersionId,
        strategyName: config.strategyName,
        parameterSet: config.parameterSet,
        costScenario: config.costScenario,
        validationConfig: { trainWindow: 120, testWindow: 40, stepSize: 40, hasOutOfSample: true, costStressPassed: true },
        outputDir: join(config.outputDir, batch, dataset.datasetKey.replace(/[^a-zA-Z0-9_-]/g, "_"))
      };
      trialResults.push(runFirstRealDatasetTrial(trialConfig));
    } catch (error) {
      failures.push(classifyTrialFailure({ errorText: error instanceof Error ? error.message : String(error) }));
    }
  }
  let result: BatchRealDatasetTrialResult = {
    batchId: batch,
    startedAt,
    completedAt: new Date().toISOString(),
    datasetCount: catalog.candidateCount,
    executedCount: trialResults.length,
    skippedCount: catalog.candidateCount - ready.length,
    failedCount: failures.length,
    trialResults,
    skippedReasons,
    failures,
    batchDossierPath: null,
    batchJsonPath: null,
    auditStatus: safety.blocked || failures.some((failure) => failure.severity === "blocked") ? "BLOCKED" : skippedReasons.length > 0 || failures.length > 0 || trialResults.length === 0 ? "WARNING" : "PASS"
  };
  const paths = writeBatchSummary(result, config.outputDir);
  buildArtifactManifestIndex({
    records: [
      {
        artifactId: `artifact_${computeArtifactHash(readFileSync(paths.markdownPath)).slice(0, 16)}`,
        type: "batch_report",
        createdAt: new Date().toISOString(),
        path: paths.markdownPath,
        sha256: computeArtifactHash(readFileSync(paths.markdownPath)),
        linkedExperimentId: null,
        linkedStrategyVersion: config.strategyVersionId,
        summary: "batch real offline trial markdown"
      },
      {
        artifactId: `artifact_${computeArtifactHash(readFileSync(paths.jsonPath)).slice(0, 16)}`,
        type: "batch_report",
        createdAt: new Date().toISOString(),
        path: paths.jsonPath,
        sha256: computeArtifactHash(readFileSync(paths.jsonPath)),
        linkedExperimentId: null,
        linkedStrategyVersion: config.strategyVersionId,
        summary: "batch real offline trial json"
      }
    ],
    manifestPath: join(config.outputDir, "artifacts_manifest.json")
  });
  result = { ...result, batchDossierPath: paths.markdownPath, batchJsonPath: paths.jsonPath };
  return result;
}

export function summarizeBatchTrialResults(result: BatchRealDatasetTrialResult): {
  status: BatchRealDatasetTrialResult["auditStatus"];
  text: string;
} {
  return {
    status: result.auditStatus,
    text: `executed=${result.executedCount}; skipped=${result.skippedCount}; failed=${result.failedCount}`
  };
}
