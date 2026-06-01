import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildArtifactManifestIndex, type ArtifactManifestIndex } from "./artifactManifest.ts";
import { computeArtifactHash, type ResearchArtifactRecord } from "./artifactStore.ts";
import { auditCandidatePromotion, type CandidatePromotionAudit } from "./candidatePromotionAudit.ts";
import { createDatasetManifest, type DatasetManifest } from "./datasetManifest.ts";
import { recordDataTransform, type DataLineageRecord } from "./dataLineage.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import { createExperiment, recordExperimentResult, type ExperimentRecord } from "./experimentRegistry.ts";
import { evaluateLocalBuildGate, type LocalBuildGateStatus } from "./localBuildGate.ts";
import { evaluateRealDataGate, type RealDataGateStatus } from "./realDataGate.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { generateStrategyLabDossierJson, generateStrategyLabDossierMarkdown, validateStrategyLabDossier } from "./strategyLabDossier.ts";
import { runStrategyLabPipeline, summarizeStrategyLabPipeline, type StrategyLabPipelineResult } from "./strategyLabPipeline.ts";
import { computeParameterSchemaHash, computeStrategyLogicHash, registerStrategyVersion, type StrategyVersion } from "./strategyVersionRegistry.ts";
import { classifyTrialFailure, type TrialFailureReport } from "./trialFailureClassifier.ts";
import { buildUserOfflineDataCatalog } from "./userOfflineDataCatalog.ts";
import { validateUserOfflineDataPair, type UserOfflineIntakeReport } from "./userOfflineDataIntake.ts";
import { validateSafetyBoundary } from "./safety.ts";
import { getKlineWorkspacePaths, KLINE_WORKSPACE_NAME } from "./klineWorkspace.ts";

export interface RealDatasetStrategyLabRunConfig {
  csvPath: string;
  metaPath: string;
  strategyFamily: string;
  strategyVersionId: string;
  outputDir: string;
  costScenario: string;
  localBuildGateStatus?: LocalBuildGateStatus;
}

export interface RealDatasetStrategyLabRunResult {
  intakeReport: UserOfflineIntakeReport;
  datasetManifest: DatasetManifest | null;
  dataLineage: DataLineageRecord | null;
  experimentRecord: ExperimentRecord | null;
  strategyVersion: StrategyVersion | null;
  strategyLabPipelineResult: StrategyLabPipelineResult | null;
  dossierPath: string | null;
  dossierJsonPath: string | null;
  artifactManifestUpdate: ArtifactManifestIndex | null;
  promotionDecision: CandidatePromotionAudit | null;
  auditSummary: string;
  verdict: "pass" | "warning" | "blocked" | "waiting_for_user_data";
  warnings: string[];
  blockingReasons: string[];
  failures: TrialFailureReport[];
}

function artifactRecord(path: string, type: ResearchArtifactRecord["type"], summary: string, experimentId: string | null, strategyVersionId: string | null): ResearchArtifactRecord {
  const content = readFileSync(path);
  return {
    artifactId: `artifact_${computeArtifactHash(content).slice(0, 16)}`,
    type,
    createdAt: new Date().toISOString(),
    path,
    sha256: computeArtifactHash(content),
    linkedExperimentId: experimentId,
    linkedStrategyVersion: strategyVersionId,
    summary
  };
}

function readMeta(path: string): { sourceLabel?: string; exchangeLabel?: string; symbol?: string; timeframe?: string; sourceType?: string } {
  return JSON.parse(readFileSync(path, "utf8")) as { sourceLabel?: string; exchangeLabel?: string; symbol?: string; timeframe?: string; sourceType?: string };
}

function klineWorkspaceProjectRoot(...paths: string[]): string | null {
  for (const path of paths) {
    const normalized = path.replaceAll("\\", "/");
    const marker = `/${KLINE_WORKSPACE_NAME}`;
    const index = normalized.indexOf(marker);
    if (index >= 0) return normalized.slice(0, index) || ".";
    if (normalized.startsWith(KLINE_WORKSPACE_NAME)) return ".";
  }
  return null;
}

function outputTargets(config: RealDatasetStrategyLabRunConfig): {
  datasetStorePath: string;
  lineagePath: string;
  strategyRegistryPath: string;
  experimentRegistryPath: string;
  dossierDir: string;
  artifactManifestPath: string;
  artifactDirs?: Parameters<typeof runStrategyLabPipeline>[0]["artifactDirs"];
} {
  const projectRoot = klineWorkspaceProjectRoot(config.outputDir, config.csvPath, config.metaPath);
  if (!projectRoot) {
    return {
      datasetStorePath: join(config.outputDir, "datasets.json"),
      lineagePath: join(config.outputDir, "data_lineage.json"),
      strategyRegistryPath: join(config.outputDir, "strategy_versions.json"),
      experimentRegistryPath: join(config.outputDir, "experiments.json"),
      dossierDir: join(config.outputDir, "strategy_lab_dossiers"),
      artifactManifestPath: join(config.outputDir, "artifacts_manifest.json")
    };
  }
  const workspace = getKlineWorkspacePaths(projectRoot);
  return {
    datasetStorePath: join(workspace.indexesDir, "datasets.json"),
    lineagePath: join(workspace.indexesDir, "data_lineage.json"),
    strategyRegistryPath: join(workspace.indexesDir, "strategy_versions.json"),
    experimentRegistryPath: join(workspace.indexesDir, "experiments.json"),
    dossierDir: workspace.dossiersDir,
    artifactManifestPath: join(workspace.indexesDir, "artifacts_manifest.json"),
    artifactDirs: {
      matrixResultsDir: workspace.matrixResultsDir,
      candidateRankingsDir: workspace.candidateRankingsDir,
      paperReplaysDir: workspace.paperReplaysDir
    }
  };
}

export function runRealDatasetStrategyLab(config: RealDatasetStrategyLabRunConfig): RealDatasetStrategyLabRunResult {
  const safety = validateSafetyBoundary();
  const intakeReport = validateUserOfflineDataPair(config.csvPath, config.metaPath);
  if (!intakeReport.readyForTrial) {
    return {
      intakeReport,
      datasetManifest: null,
      dataLineage: null,
      experimentRecord: null,
      strategyVersion: null,
      strategyLabPipelineResult: null,
      dossierPath: null,
      dossierJsonPath: null,
      artifactManifestUpdate: null,
      promotionDecision: null,
      auditSummary: "intake_not_ready",
      verdict: "waiting_for_user_data",
      warnings: intakeReport.warnings,
      blockingReasons: intakeReport.blockingReasons,
      failures: [classifyTrialFailure({ errorText: intakeReport.blockingReasons.join(",") || "data_missing" })]
    };
  }
  const meta = readMeta(config.metaPath);
  if (meta.sourceType !== "user_offline") {
    return { intakeReport, datasetManifest: null, dataLineage: null, experimentRecord: null, strategyVersion: null, strategyLabPipelineResult: null, dossierPath: null, dossierJsonPath: null, artifactManifestUpdate: null, promotionDecision: null, auditSummary: "source_type_not_user_offline", verdict: "blocked", warnings: [], blockingReasons: ["source_type_not_user_offline"], failures: [classifyTrialFailure({ errorText: "provenance_invalid" })] };
  }
  mkdirSync(config.outputDir, { recursive: true });
  const targets = outputTargets(config);
  const imported = importOfflineMarketData(readFileSync(config.csvPath, "utf8"), {
    filename: config.csvPath,
    symbol: meta.symbol,
    timeframe: meta.timeframe,
    sourceLabel: meta.sourceLabel
  });
  const quality = validateOHLCVData(imported.rows);
  const datasetManifest = createDatasetManifest({
    datasetId: imported.datasetId,
    filename: imported.filename,
    rows: imported.rows,
    symbol: imported.symbol,
    timeframe: imported.timeframe,
    sourceLabel: meta.sourceLabel ?? "unknown",
    sourceType: "user_offline",
    exchangeLabel: meta.exchangeLabel ?? "unknown",
    schemaType: imported.schemaType,
    dataQualityReport: quality,
    regimeCoverageSummary: "strategy_lab_not_labeled",
    hasOutOfSample: false,
    costStressPassed: false,
    insufficientHistory: intakeReport.contractVerdict === "insufficient_history",
    warnings: intakeReport.warnings,
    manifestPath: targets.datasetStorePath
  });
  const dataLineage = recordDataTransform({
    datasetId: datasetManifest.datasetId,
    parentDatasetId: null,
    transformType: "import",
    transformConfig: { strategyLabBridge: true, noNetworkDownload: true },
    inputHash: datasetManifest.sha256,
    outputHash: datasetManifest.sha256,
    notes: ["Phase 12 strategy lab bridge import"],
    lineagePath: targets.lineagePath
  });
  const strategyVersion = registerStrategyVersion({
    strategyId: config.strategyVersionId,
    strategyName: config.strategyFamily,
    version: config.strategyVersionId,
    logicHash: computeStrategyLogicHash(`${config.strategyFamily}:${config.strategyVersionId}:strategy_lab`),
    parameterSchemaHash: computeParameterSchemaHash(["entry", "exit", "matrix", "paper_replay"]),
    description: "Phase 12 strategy lab bridge binding",
    allowedRegimes: ["trend_up", "trend_down", "range", "high_volatility"],
    blockedRegimes: ["panic", "low_liquidity"],
    riskRules: ["research only", "paper replay only", "no live execution"],
    changeLog: ["registered for Phase 12 strategy lab"],
    status: "research",
    registryPath: targets.strategyRegistryPath
  });
  const experimentRecord = createExperiment({
    researcher: "codex",
    strategyName: config.strategyFamily,
    strategyVersion: config.strategyVersionId,
    datasetIds: [datasetManifest.datasetId],
    timeframes: [datasetManifest.timeframe],
    parameterSet: { strategyLabBridge: true },
    testedParameterCount: 1,
    randomSeed: 42,
    validationMethod: "strategy_lab_pipeline",
    walkForwardConfig: { notRunInBridge: true },
    permutationConfig: { notRunInBridge: true },
    costModelConfig: { scenario: config.costScenario },
    notes: ["Phase 12 strategy lab bridge run"],
    registryPath: targets.experimentRegistryPath
  });
  const pipeline = runStrategyLabPipeline({
    datasetId: datasetManifest.datasetId,
    datasetRows: imported.rows,
    datasetManifest,
    strategyFamily: config.strategyFamily,
    strategyVersionId: config.strategyVersionId,
    costScenario: config.costScenario,
    rebateRates: [0, 0.2, 0.4, 0.6, 0.8],
    runEntryLab: true,
    runExitLab: true,
    runStoplossMatrix: true,
    runTakeprofitMatrix: true,
    runTrailingStopMatrix: true,
    runTimeStopMatrix: true,
    runPositionSizingLab: true,
    runFeeRebateMatrix: true,
    runFakeBreakoutLab: true,
    runCandidateRanking: true,
    runPaperReplay: true,
    outputDir: config.outputDir,
    artifactDirs: targets.artifactDirs
  });
  const topCandidate = pipeline.candidateRankingResult[0];
  const promotionDecision = topCandidate ? auditCandidatePromotion({
    candidateId: topCandidate.candidateId,
    datasetId: datasetManifest.datasetId,
    strategyVersionId: config.strategyVersionId,
    candidateVerdict: topCandidate.verdict,
    rankingScore: topCandidate.scoreComponents.totalScore,
    dataSourceType: datasetManifest.sourceType,
    hasRealData: true,
    hasOOS: false,
    hasWalkForward: false,
    hasTCA: true,
    hasExecutionSimulation: true,
    hasPaperReplay: Boolean(pipeline.paperReplayResult),
    hasSignalRegistry: pipeline.signalRegistrySummary.recordedSignalCount > 0,
    hasFailureMemory: pipeline.failureMemorySummary.recordedFailureCount > 0,
    rebateDependency: pipeline.feeRebateMatrixResult?.verdict === "rebate_dependent" ? "high" : "low",
    executionFragility: topCandidate.downgradeReasons.includes("execution_fragile") ? "high" : "medium",
    riskBudgetBreaches: topCandidate.downgradeReasons.includes("risk_budget_breach") ? 1 : 0,
    grantedPromotionLevel: topCandidate.verdict === "paper_replay_candidate" ? "L5_PAPER_CANDIDATE" : "L3_WALK_FORWARD_PASS"
  }) : null;
  const localBuildGate = config.localBuildGateStatus ?? evaluateLocalBuildGate(null);
  const realDataGate = evaluateRealDataGate(buildUserOfflineDataCatalog(dirname(config.csvPath)));
  const dossier = {
    dossierId: `strategy_lab_dossier_${datasetManifest.datasetId}`,
    generatedAt: new Date().toISOString(),
    safetyStatus: safety,
    localBuildGate,
    realDataGate,
    datasetManifest,
    strategyVersionId: config.strategyVersionId,
    featureStoreCoverageSummary: "Phase 12 bridge uses Phase 10 Feature Store definitions.",
    entryLabSummary: `rules=${pipeline.entryLabResult.length}`,
    exitLabSummary: `rules=${pipeline.exitLabResult.length}`,
    matrixArtifacts: pipeline.artifactRecords.filter((artifact): artifact is import("./matrixResultStore.ts").MatrixArtifactRecord => "matrixType" in artifact),
    candidateRankingArtifact: pipeline.artifactRecords.find((artifact): artifact is import("./candidateRankingStore.ts").CandidateRankingArtifact => "rankingId" in artifact),
    paperReplayArtifact: pipeline.artifactRecords.find((artifact): artifact is import("./paperReplayStore.ts").PaperReplayArtifact => "summaryPath" in artifact),
    signalRegistryBridge: pipeline.signalRegistrySummary,
    failureMemoryBridge: pipeline.failureMemorySummary,
    candidatePromotionAudit: promotionDecision ?? undefined,
    knownLimitations: ["offline historical research only", "frontend build/dev still user-verified only", "no live execution in MVP"],
    requiredNextActions: ["add OOS walk-forward evidence", "complete local build verification", "human review before any manual candidate label"],
    finalVerdict: promotionDecision?.verdict === "blocked" || safety.blocked ? "BLOCKED" as const : pipeline.finalVerdict === "paper_replay_candidate" ? "PAPER_SIMULATION" as const : "OBSERVE_ONLY" as const
  };
  const markdown = generateStrategyLabDossierMarkdown(dossier);
  const json = generateStrategyLabDossierJson(dossier);
  const dossierDir = targets.dossierDir;
  mkdirSync(dossierDir, { recursive: true });
  const dossierPath = join(dossierDir, `${dossier.dossierId}.md`);
  const dossierJsonPath = join(dossierDir, `${dossier.dossierId}.json`);
  writeFileSync(dossierPath, markdown);
  writeFileSync(dossierJsonPath, json);
  const validation = validateStrategyLabDossier({ markdown, jsonPath: dossierJsonPath });
  const records = [
    artifactRecord(dossierPath, "strategy_report", "Phase 12 strategy lab dossier markdown", experimentRecord.experimentId, config.strategyVersionId),
    artifactRecord(dossierJsonPath, "json", "Phase 12 strategy lab dossier json", experimentRecord.experimentId, config.strategyVersionId)
  ];
  const artifactManifestUpdate = buildArtifactManifestIndex({ records, manifestPath: targets.artifactManifestPath });
  recordExperimentResult({
    experimentId: experimentRecord.experimentId,
    resultSummary: summarizeStrategyLabPipeline(pipeline),
    verdict: validation.verdict === "blocked" ? "reject" : "warning",
    artifactPaths: records.map((record) => record.path),
    registryPath: targets.experimentRegistryPath
  });
  return {
    intakeReport,
    datasetManifest,
    dataLineage,
    experimentRecord,
    strategyVersion,
    strategyLabPipelineResult: pipeline,
    dossierPath,
    dossierJsonPath,
    artifactManifestUpdate,
    promotionDecision,
    auditSummary: validation.verdict,
    verdict: validation.verdict === "blocked" || safety.blocked ? "blocked" : pipeline.warnings.length > 0 ? "warning" : "pass",
    warnings: [...intakeReport.warnings, ...pipeline.warnings, ...validation.warnings],
    blockingReasons: [...pipeline.blockingReasons, ...validation.forbiddenWordsFound],
    failures: []
  };
}
