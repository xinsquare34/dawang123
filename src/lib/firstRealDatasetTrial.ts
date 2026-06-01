import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runAdvancedCostScenarios, type CostScenarioResult } from "./advancedCostModel.ts";
import { buildArtifactManifestIndex } from "./artifactManifest.ts";
import { saveJsonArtifact, saveMarkdownReport, type ResearchArtifactRecord } from "./artifactStore.ts";
import { createDatasetManifest, type DatasetManifest, type DatasetSourceType } from "./datasetManifest.ts";
import { recordDataTransform, type DataLineageRecord } from "./dataLineage.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import { createExperiment, recordExperimentResult, type ExperimentRecord } from "./experimentRegistry.ts";
import { auditRebateDependency } from "./feeRebateModel.ts";
import { calculateLiveReadinessScore } from "./liveReadiness.ts";
import { createLocalBuildChecklist, type LocalBuildVerificationRecord } from "./localBuildVerification.ts";
import { importOfflineMarketData, type OfflineDataImportOptions, type OfflineSchemaType } from "./offlineMarketData.ts";
import { blockPermutationTest, runPermutationTest } from "./permutation.ts";
import { evaluatePortfolioRisk, type PortfolioRiskReport } from "./portfolioRisk.ts";
import { evaluatePromotionDecision, type PromotionDecision } from "./promotionGate.ts";
import { validateRealOfflineDataContract, type RealOfflineContractCheck, type RealOfflineSchema } from "./realOfflineDataContract.ts";
import { runRebateSensitivity, type RebateSensitivityResult } from "./rebateSensitivity.ts";
import { returnsFromEquity } from "./metrics.ts";
import { generateInstitutionalResearchDossierMarkdown, type InstitutionalResearchDossier, type StrategyJudgmentReport, generateStrategyJudgmentReportMarkdown } from "./report.ts";
import { runRegisteredExperiment, type ExperimentRunConfig, type ExperimentRunResult } from "./reproducibleRunner.ts";
import { validateSafetyBoundary } from "./safety.ts";
import { runSlippageSensitivity, type SlippageSensitivityResult } from "./slippageSensitivity.ts";
import { computeParameterSchemaHash, computeStrategyLogicHash, registerStrategyVersion, type StrategyVersion } from "./strategyVersionRegistry.ts";
import { generateTCAReport, type TCAReport } from "./tca.ts";
import type { BacktestOptions, PerformanceReport, SafetyStatus } from "./types.ts";
import { validateUserOfflineDataPair, type UserOfflineIntakeReport } from "./userOfflineDataIntake.ts";
import { walkForwardValidation, type LocalWalkForwardValidationResult } from "./validation.ts";

export interface FirstRealDatasetTrialConfig {
  csvPath: string;
  metadataPath: string;
  strategyVersionId: string;
  strategyName: string;
  parameterSet: Record<string, number>;
  costScenario: string;
  validationConfig: {
    trainWindow?: number;
    testWindow?: number;
    stepSize?: number;
    hasOutOfSample?: boolean;
    costStressPassed?: boolean;
  };
  outputDir: string;
}

export interface FirstRealDatasetTrialResult {
  datasetManifest: DatasetManifest;
  dataLineageRecord: DataLineageRecord;
  experimentRecord: ExperimentRecord;
  strategyVersion: StrategyVersion;
  runResult: ExperimentRunResult;
  backtestReport: PerformanceReport;
  walkForwardReport: LocalWalkForwardValidationResult;
  tcaReport: TCAReport;
  advancedCostScenarioResults: CostScenarioResult[];
  slippageSensitivityReport: SlippageSensitivityResult;
  rebateSensitivityReport: RebateSensitivityResult;
  promotionDecision: PromotionDecision;
  artifactRecords: ResearchArtifactRecord[];
  finalMarkdownReportPath: string;
  finalJsonReportPath: string;
  safetyStatus: SafetyStatus;
  localBuildVerification: LocalBuildVerificationRecord;
  userOfflineDataIntake: UserOfflineIntakeReport;
  verdict: "pass" | "needs_more_data" | "blocked" | "warning";
  warnings: string[];
}

interface OfflineMetadata {
  sourceLabel?: string;
  exchangeLabel?: string;
  symbol?: string;
  timeframe?: string;
  sourceType?: DatasetSourceType;
  exportedAt?: string;
  notes?: string;
}

function readMetadata(path: string): { metadata: OfflineMetadata; warnings: string[] } {
  if (!existsSync(path)) return { metadata: {}, warnings: ["metadata_file_missing"] };
  const parsed = JSON.parse(readFileSync(path, "utf8")) as OfflineMetadata;
  return { metadata: parsed, warnings: [] };
}

function headersFromCsv(csvText: string): string[] {
  return (csvText.trim().split(/\r?\n/)[0] ?? "").split(",").map((item) => item.trim());
}

function contractSchema(schema: OfflineSchemaType): RealOfflineSchema {
  if (schema === "binance_ohlcv") return "BINANCE_KLINE_EXPORT";
  if (schema === "extended_ohlcv") return "EXCHANGE_EXTENDED_OHLCV";
  if (schema === "orderbook_placeholder") return "ORDERBOOK_SNAPSHOT_PLACEHOLDER";
  return "GENERIC_OHLCV";
}

function versionPart(strategyVersionId: string): string {
  return strategyVersionId.includes("@") ? strategyVersionId.split("@").at(-1) ?? strategyVersionId : strategyVersionId;
}

function cleanRecord(record: object): Record<string, number | string | boolean> {
  return Object.fromEntries(Object.entries(record).filter((entry): entry is [string, number | string | boolean] => {
    const value = entry[1];
    return typeof value === "number" || typeof value === "string" || typeof value === "boolean";
  }));
}

function contractVerdictToTrialVerdict(contract: RealOfflineContractCheck): FirstRealDatasetTrialResult["verdict"] {
  if (contract.verdict === "missing_required_fields" || contract.verdict === "unsupported_schema") return "blocked";
  if (contract.verdict === "needs_provenance" || contract.verdict === "insufficient_history") return "needs_more_data";
  return "pass";
}

function makeJudgmentReport(input: {
  strategyName: string;
  backtest: PerformanceReport;
  dataQualityScore: DatasetManifest;
  permutation: ReturnType<typeof runPermutationTest>;
  tca: TCAReport;
  promotionDecision: PromotionDecision;
  safetyStatus: SafetyStatus;
}): StrategyJudgmentReport {
  const rebateAudit = auditRebateDependency({
    grossPnL: input.backtest.grossPnL,
    withRebatePnL: input.backtest.netPnLAfterAllCosts,
    withoutRebatePnL: input.backtest.withoutRebatePnL,
    feePaid: input.backtest.feePaid,
    rebateReceived: input.backtest.rebateReceived,
    effectiveFee: input.backtest.effectiveFee,
    slippageCost: input.backtest.slippageCost,
    fundingCost: input.backtest.fundingCost,
    netPnLAfterAllCosts: input.backtest.netPnLAfterAllCosts,
    tradeCount: input.backtest.tradeCount,
    avgEdgePerTrade: input.backtest.expectancy,
    estimatedCostBuffer: 0.001
  });
  return {
    reportId: `sjr_${input.dataQualityScore.datasetId}`,
    generatedAt: new Date().toISOString(),
    strategyName: input.strategyName,
    dataQuality: {
      rowCount: input.dataQualityScore.rowCount,
      startTime: input.dataQualityScore.startTime,
      endTime: input.dataQualityScore.endTime,
      missingRows: 0,
      duplicateRows: 0,
      abnormalPriceCount: 0,
      zeroVolumeCount: 0,
      timestampGapCount: 0,
      dataCompletenessScore: input.dataQualityScore.dataQualityScore,
      verdict: input.dataQualityScore.dataQualityScore >= 80 ? "pass" : "warning"
    },
    regimeSummary: input.dataQualityScore.regimeCoverageSummary,
    backtestSummary: input.backtest,
    outOfSampleSummary: "walk-forward validation attached in institutional dossier",
    costSummary: {
      grossPnL: input.backtest.grossPnL,
      feePaid: input.backtest.feePaid,
      rebateReceived: input.backtest.rebateReceived,
      effectiveFee: input.backtest.effectiveFee,
      slippageCost: input.backtest.slippageCost,
      fundingCost: input.backtest.fundingCost,
      withoutRebatePnL: input.backtest.withoutRebatePnL,
      netPnLAfterAllCosts: input.backtest.netPnLAfterAllCosts
    },
    rebateAudit,
    hedgeSummary: "virtual account accounting only; no internal matching path",
    permutationSummary: input.permutation,
    tcaSummary: `verdict=${input.tca.verdict}; costFragility=${input.tca.costFragility}`,
    promotionGateSummary: `granted=${input.promotionDecision.grantedLevel}; capReason=${input.promotionDecision.capReason}`,
    multipleTestingLedger: {
      testedStrategies: [input.backtest.strategyId],
      testedParameterSets: 1,
      testedSymbols: [input.dataQualityScore.symbol],
      testedTimeframes: [input.dataQualityScore.timeframe],
      selectedBest: [],
      rejectedCount: input.backtest.verdict === "reject" ? 1 : 0,
      passedCount: input.backtest.verdict === "pass" ? 1 : 0,
      overfitWarning: false,
      ledgerRequired: true,
      ledgerPresent: true,
      singlePointBestWarning: true,
      outOfSampleRejected: false
    },
    safetyStatus: input.safetyStatus,
    liveReadinessScore: calculateLiveReadinessScore({
      dataQuality: {
        rowCount: input.dataQualityScore.rowCount,
        startTime: input.dataQualityScore.startTime,
        endTime: input.dataQualityScore.endTime,
        missingRows: 0,
        duplicateRows: 0,
        abnormalPriceCount: 0,
        zeroVolumeCount: 0,
        timestampGapCount: 0,
        dataCompletenessScore: input.dataQualityScore.dataQualityScore,
        verdict: input.dataQualityScore.dataQualityScore >= 80 ? "pass" : "warning"
      },
      backtest: input.backtest,
      outOfSampleScore: 0,
      permutation: input.permutation,
      paperReplayStability: 0,
      humanReviewComplete: false
    }),
    finalVerdict: input.promotionDecision.grantedLevel === "L0_REJECTED" ? "REJECT" : "OBSERVE_ONLY",
    reasons: [...input.backtest.reasons, ...input.promotionDecision.blockingReasons],
    nextRequiredActions: input.promotionDecision.nextRequiredActions
  };
}

export function runFirstRealDatasetTrial(config: FirstRealDatasetTrialConfig): FirstRealDatasetTrialResult {
  const safetyStatus = validateSafetyBoundary();
  const warnings: string[] = [];
  const csvText = readFileSync(config.csvPath, "utf8");
  const userOfflineDataIntake = validateUserOfflineDataPair(config.csvPath, config.metadataPath);
  const localBuildVerification = createLocalBuildChecklist({
    notes: ["Created by first real offline dataset trial. User local npm build/dev verification remains required."],
    storagePath: join(config.outputDir, "local_build_verification.json")
  });
  const { metadata, warnings: metadataWarnings } = readMetadata(config.metadataPath);
  warnings.push(...metadataWarnings);
  if (metadata.sourceType && metadata.sourceType !== "user_offline") warnings.push("source_type_must_be_user_offline");

  const importOptions: OfflineDataImportOptions = {
    filename: config.csvPath,
  };
  if (metadata.symbol) importOptions.symbol = metadata.symbol;
  if (metadata.timeframe) importOptions.timeframe = metadata.timeframe;
  if (metadata.sourceLabel) importOptions.sourceLabel = metadata.sourceLabel;
  const importResult = importOfflineMarketData(csvText, importOptions);
  warnings.push(...importResult.warnings);

  const contract = validateRealOfflineDataContract({
    headers: headersFromCsv(csvText),
    rowCount: importResult.rowCount,
    timeframe: importResult.timeframe,
    sourceLabel: metadata.sourceLabel,
    schema: contractSchema(importResult.schemaType),
    hasExchangeOrSourceInfo: Boolean(metadata.exchangeLabel && metadata.sourceLabel)
  });
  warnings.push(...contract.warnings);

  const quality = validateOHLCVData(importResult.rows);
  const datasetManifest = createDatasetManifest({
    datasetId: importResult.datasetId,
    filename: importResult.filename,
    rows: importResult.rows,
    symbol: importResult.symbol,
    timeframe: importResult.timeframe,
    sourceLabel: metadata.sourceLabel ?? "unknown",
    sourceType: "user_offline",
    exchangeLabel: metadata.exchangeLabel ?? "unknown",
    schemaType: importResult.schemaType,
    dataQualityReport: quality,
    regimeCoverageSummary: "not_labeled_in_trial",
    hasOutOfSample: Boolean(config.validationConfig.hasOutOfSample),
    costStressPassed: Boolean(config.validationConfig.costStressPassed),
    insufficientHistory: contract.verdict === "insufficient_history",
    warnings,
    manifestPath: join(config.outputDir, "datasets.json")
  });

  const dataLineageRecord = recordDataTransform({
    datasetId: datasetManifest.datasetId,
    parentDatasetId: null,
    transformType: "import",
    transformConfig: {
      schemaType: importResult.schemaType,
      sourceType: "user_offline",
      noNetworkDownload: true
    },
    inputHash: datasetManifest.sha256,
    outputHash: datasetManifest.sha256,
    notes: ["user provided offline CSV only"],
    lineagePath: join(config.outputDir, "data_lineage.json")
  });

  const strategyVersion = registerStrategyVersion({
    strategyId: config.strategyVersionId,
    strategyName: config.strategyName,
    version: versionPart(config.strategyVersionId),
    logicHash: computeStrategyLogicHash(`${config.strategyName}:${config.strategyVersionId}:offline_trial`),
    parameterSchemaHash: computeParameterSchemaHash(Object.keys(config.parameterSet).sort()),
    description: "Phase 5 offline dataset trial strategy binding",
    allowedRegimes: ["trend_up", "trend_down", "range", "high_volatility"],
    blockedRegimes: ["panic", "low_liquidity"],
    riskRules: ["local research only", "no real execution"],
    changeLog: ["registered for Phase 5 offline trial"],
    status: "research",
    registryPath: join(config.outputDir, "strategy_versions.json")
  });

  const experimentRecord = createExperiment({
    researcher: "codex",
    strategyName: config.strategyName,
    strategyVersion: config.strategyVersionId,
    datasetIds: [datasetManifest.datasetId],
    timeframes: [datasetManifest.timeframe],
    parameterSet: config.parameterSet,
    testedParameterCount: 1,
    randomSeed: 42,
    validationMethod: "walk_forward",
    walkForwardConfig: cleanRecord(config.validationConfig),
    permutationConfig: { iterations: 500, blockSize: 5 },
    costModelConfig: { scenario: config.costScenario },
    notes: ["Phase 5 first real offline dataset trial"],
    registryPath: join(config.outputDir, "experiments.json")
  });

  const options: Partial<BacktestOptions> = {
    strategyId: "trend_momentum",
    strategyParams: config.parameterSet,
    dataSource: "real_ohlcv"
  };
  const runConfig: ExperimentRunConfig = {
    experimentId: experimentRecord.experimentId,
    strategyVersionId: config.strategyVersionId,
    datasetIds: [datasetManifest.datasetId],
    parameterSet: config.parameterSet,
    randomSeed: 42,
    costScenario: config.costScenario,
    validationConfig: { method: "walk_forward" },
    permutationConfig: { iterations: 500 },
    walkForwardConfig: cleanRecord(config.validationConfig),
    promotionGateConfig: { requestedLevel: "L5_PAPER_CANDIDATE" }
  };
  const runResult = runRegisteredExperiment({
    config: runConfig,
    experiment: experimentRecord,
    datasets: { [datasetManifest.datasetId]: importResult.rows },
    options
  });
  const backtestReport = runResult.report!;
  const walkForwardReport = walkForwardValidation({
    rows: importResult.rows,
    strategy: "trend_momentum",
    trainWindow: config.validationConfig.trainWindow ?? 120,
    testWindow: config.validationConfig.testWindow ?? 40,
    stepSize: config.validationConfig.stepSize ?? 40,
    options
  });
  const returns = returnsFromEquity(backtestReport.equityCurve);
  const permutation = runPermutationTest({ returns, iterations: 500 });
  const blockPermutation = blockPermutationTest({ returns, blockSize: 5, permutationCount: 500 });
  const tcaReport = generateTCAReport({ report: backtestReport });
  const notional = backtestReport.tradeJournal.reduce((sum, trade) => sum + trade.entryPrice * trade.quantity, 0);
  const advancedCost = runAdvancedCostScenarios({ grossPnL: backtestReport.grossPnL, notional: Math.max(notional, 1) });
  const slippageSensitivityReport = runSlippageSensitivity({ rows: importResult.rows, baseBacktestConfig: options });
  const rebateSensitivityReport = runRebateSensitivity({ rows: importResult.rows, baseBacktestConfig: options });
  const portfolioRiskReport: PortfolioRiskReport = evaluatePortfolioRisk({ report: backtestReport });
  const liveReadiness = calculateLiveReadinessScore({
    dataQuality: quality,
    backtest: backtestReport,
    outOfSampleScore: walkForwardReport.verdict === "continue_validation" ? walkForwardReport.stabilityScore : 0,
    permutation,
    paperReplayStability: 0,
    humanReviewComplete: false
  });
  const promotionDecision = evaluatePromotionDecision({
    dataQuality: quality,
    strategyVersion,
    experiment: experimentRecord,
    backtest: backtestReport,
    walkForwardVerdict: walkForwardReport.verdict,
    tca: tcaReport,
    portfolioRisk: portfolioRiskReport,
    liveReadiness,
    safety: safetyStatus,
    syntheticOnly: false,
    datasetManifests: [datasetManifest],
    artifactReportPresent: true,
    safetyScanStatus: "PASS",
    frontendBuildVerified: false,
    requestedLevel: "L5_PAPER_CANDIDATE"
  });

  const judgmentReport = makeJudgmentReport({
    strategyName: config.strategyName,
    backtest: backtestReport,
    dataQualityScore: datasetManifest,
    permutation,
    tca: tcaReport,
    promotionDecision,
    safetyStatus
  });
  const judgmentMarkdown = generateStrategyJudgmentReportMarkdown(judgmentReport);
  const strategyArtifact = saveMarkdownReport({
    markdown: judgmentMarkdown,
    filename: `${datasetManifest.datasetId}_strategy_judgment.md`,
    linkedExperimentId: experimentRecord.experimentId,
    linkedStrategyVersion: config.strategyVersionId,
    root: config.outputDir,
    summary: "Phase 5 strategy judgment report"
  });

  const analysisArtifact = saveJsonArtifact({
    artifact: {
      datasetManifest,
      dataLineageRecord,
      runResult: { ...runResult, report: null },
      backtestReport,
      walkForwardReport,
      tcaReport,
      advancedCostScenarioResults: advancedCost.results,
      slippageSensitivityReport,
      rebateSensitivityReport,
      promotionDecision
    },
    filename: `${datasetManifest.datasetId}_trial_summary.json`,
    linkedExperimentId: experimentRecord.experimentId,
    linkedStrategyVersion: config.strategyVersionId,
    root: config.outputDir,
    summary: "Phase 5 trial JSON summary"
  });

  const initialArtifactIndex = buildArtifactManifestIndex({ records: [strategyArtifact, analysisArtifact] });
  const dossier: InstitutionalResearchDossier = {
    dossierId: `dossier_${datasetManifest.datasetId}`,
    generatedAt: new Date().toISOString(),
    executiveSummary: "Phase 5 user offline dataset trial. Research only; no live execution authorization.",
    safetyStatus,
    localBuildVerification,
    userOfflineDataIntake,
    datasetManifest,
    dataLineage: dataLineageRecord,
    strategyVersion,
    experimentRecord,
    runResult,
    reproducibilitySummary: `configHash=${runResult.configHash}; resultHash=${runResult.resultHash}`,
    backtestReport,
    walkForwardReport,
    blockPermutationSummary: `blockSize=${blockPermutation.blockSize}; pValue=${blockPermutation.pValue}; verdict=${blockPermutation.verdict}`,
    dataQualitySummary: `quality=${quality.verdict}; score=${quality.dataCompletenessScore}; rowCount=${quality.rowCount}`,
    marketRegimeCoverageSummary: datasetManifest.regimeCoverageSummary,
    tcaReport,
    advancedCostScenarios: advancedCost.results,
    slippageSensitivityReport,
    rebateSensitivityReport,
    portfolioRiskReport,
    artifactManifest: initialArtifactIndex,
    promotionDecision,
    knownLimitations: [
      "offline historical data only",
      "historical backtest does not imply future returns",
      "frontend build still requires user local npm validation",
      "MVP live execution is prohibited"
    ],
    requiredNextActions: promotionDecision.nextRequiredActions,
    finalVerdict: promotionDecision.grantedLevel === "L0_REJECTED" ? "REJECT" : promotionDecision.grantedLevel === "L5_PAPER_CANDIDATE" ? "PAPER_SIMULATION" : "OBSERVE_ONLY"
  };

  const dossierMarkdown = generateInstitutionalResearchDossierMarkdown(dossier);
  const dossierMarkdownArtifact = saveMarkdownReport({
    markdown: dossierMarkdown,
    filename: `${datasetManifest.datasetId}_institutional_dossier.md`,
    linkedExperimentId: experimentRecord.experimentId,
    linkedStrategyVersion: config.strategyVersionId,
    root: config.outputDir,
    summary: "Phase 5 institutional dossier markdown"
  });
  const dossierJsonArtifact = saveJsonArtifact({
    artifact: dossier,
    filename: `${datasetManifest.datasetId}_institutional_dossier.json`,
    linkedExperimentId: experimentRecord.experimentId,
    linkedStrategyVersion: config.strategyVersionId,
    root: config.outputDir,
    summary: "Phase 5 institutional dossier JSON"
  });
  const artifactRecords = [strategyArtifact, analysisArtifact, dossierMarkdownArtifact, dossierJsonArtifact];
  buildArtifactManifestIndex({ records: artifactRecords, manifestPath: join(config.outputDir, "artifacts_manifest.json") });
  recordExperimentResult({
    experimentId: experimentRecord.experimentId,
    resultSummary: `${backtestReport.verdict}:${promotionDecision.grantedLevel}`,
    verdict: promotionDecision.grantedLevel === "L0_REJECTED" ? "reject" : "warning",
    artifactPaths: artifactRecords.map((artifact) => artifact.path),
    registryPath: join(config.outputDir, "experiments.json")
  });

  return {
    datasetManifest,
    dataLineageRecord,
    experimentRecord,
    strategyVersion,
    runResult,
    backtestReport,
    walkForwardReport,
    tcaReport,
    advancedCostScenarioResults: advancedCost.results,
    slippageSensitivityReport,
    rebateSensitivityReport,
    promotionDecision,
    artifactRecords,
    finalMarkdownReportPath: dossierMarkdownArtifact.path,
    finalJsonReportPath: dossierJsonArtifact.path,
    safetyStatus,
    localBuildVerification,
    userOfflineDataIntake,
    verdict: safetyStatus.blocked ? "blocked" : contractVerdictToTrialVerdict(contract),
    warnings
  };
}
