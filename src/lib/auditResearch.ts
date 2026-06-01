import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import type { ArtifactManifestIndex } from "./artifactManifest.ts";
import type { DatasetManifest } from "./datasetManifest.ts";
import type { ExperimentRegistryStore } from "./experimentRegistry.ts";
import type { LocalBuildVerificationRecord } from "./localBuildVerification.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { scoreRealDataReadiness } from "./realDataReadiness.ts";
import { auditTimeSeriesIntegrity } from "./timeSeriesIntegrity.ts";
import { buildUserOfflineIntakeReport } from "./userOfflineDataIntake.ts";
import type { UserOfflineDatasetCatalog } from "./userOfflineDataCatalog.ts";
import { auditPromotionDecision } from "./promotionDecisionAudit.ts";
import { scanForForbiddenExecutionPaths } from "./safety.ts";
import { validateDataDirectories } from "./dataDirectoryValidator.ts";
import { buildStrategyLabResultIndex, type StrategyLabResultIndex } from "./strategyLabResultIndex.ts";
import { auditStrategyLabArtifacts } from "./strategyLabArtifactAudit.ts";
import { reviewStrategyLabDossier } from "./strategyLabDossierReview.ts";
import type { CandidateTriageReport } from "./candidateResultTriage.ts";
import { validateKlineWorkspace, getKlineWorkspacePaths } from "./klineWorkspace.ts";
import { buildKlineIsolationReport } from "./klineDataIsolationPolicy.ts";
import { validateDataSourceForHermes, type PublicDataSource } from "./publicDataSourceRegistry.ts";
import { scanDownloaderSource } from "./publicDownloaderSafety.ts";
import { verifyDownloadedDatasetManifest, type DownloadedDatasetManifest } from "./downloadedDatasetManifest.ts";
import { validateDualAccountHedgeDossier } from "./dualAccountHedgeDossier.ts";

export interface ResearchAuditReport {
  status: "PASS" | "WARNING" | "BLOCKED";
  checkedFiles: string[];
  warnings: string[];
  blocked: string[];
  blockingReasons: string[];
  nextRequiredActions: string[];
}

interface DatasetStore {
  manifests: DatasetManifest[];
}

interface StrategyVersionStore {
  versions: unknown[];
}

interface LocalBuildStore {
  records: LocalBuildVerificationRecord[];
}

interface FeatureStoreShape {
  features: Array<{ featureId?: string; status?: string; usesFutureData?: boolean; inputFields?: unknown[] }>;
}

interface SignalStoreShape {
  signals: Array<{ finalAction?: string }>;
}

interface NoteStoreShape {
  notes: Array<{ forbiddenExecutionInstructionPresent?: boolean; content?: string }>;
}

interface HumanReviewStoreShape {
  reviews: Array<{ linkedId?: string; status?: string }>;
}

interface FailureMemoryStoreShape {
  failures: Array<{ status?: string; severity?: string }>;
}

interface StrategyPortfolioStoreShape {
  portfolios?: unknown[];
  reports?: Array<{ concentrationRisk?: string; verdict?: string }>;
}

interface RiskBudgetStoreShape {
  checks?: Array<{ verdict?: string; breaches?: string[] }>;
}

interface StrategyCandidateRankingStoreShape {
  candidates?: Array<{ verdict?: string; downgradeReasons?: string[]; datasets?: string[] }>;
}

interface PaperReplayStoreShape {
  replays?: Array<{ forbiddenExecutionActionPresent?: boolean; signals?: Array<{ finalAction?: string }>; failureMemories?: unknown[] }>;
}

interface CandidateRankingArtifactShape {
  candidateCount?: number;
  topCandidates?: unknown[];
  candidates?: Array<{ verdict?: string; downgradeReasons?: string[] }>;
  verdict?: string;
}

interface PaperReplayArtifactShape {
  signalCount?: number;
  replaySeriesPath?: string;
  signalsPath?: string;
  failuresPath?: string;
  tradeJournalPath?: string;
}

interface UserCommandSummaryShape {
  status?: string;
  commands?: string[];
}

interface PublicDataSourceStore {
  sources: PublicDataSource[];
}

interface DownloadedDatasetManifestStore {
  manifests: DownloadedDatasetManifest[];
}

interface StaleLegacyMetricsStore {
  staleCount?: number;
  metrics?: Array<{ artifactPath?: string; status?: string; replacementMetric?: string }>;
}

interface DualAccountHedgeDossierShape {
  primaryEvaluationUnit?: string;
  singleLegMetricsStatus?: string;
  noLiveExecution?: boolean;
  hedgeCycleMetrics?: { hedgeCycleProfitFactorNet?: number | null; hedgeCycleExpectancyNet?: number };
  promotionDecision?: { maxAllowedStage?: string; blockedReasons?: string[] };
}

interface PaperReplayEligibilityShape {
  eligibleForPaperReplay?: boolean;
}

interface DualAccountReplayIndexShape {
  replayCount?: number;
  hedgeCycleJournalCount?: number;
  equityCurveCount?: number;
  exposureSeriesCount?: number;
  mismatchEventCount?: number;
  verdict?: string;
}

interface DualAccountEligibilityShape {
  eligibleForExpandedPaperReplay?: boolean;
  regimeAuditPass?: boolean;
  timeframeConsistencyPass?: boolean;
  blockingReasons?: string[];
}

interface HedgeCandidateRerankingShape {
  candidateCount?: number;
  candidates?: Array<{ primaryMetric?: string; verdict?: string; downgradeReasons?: string[] }>;
  primaryMetric?: string;
  verdict?: string;
  downgradeReasons?: string[];
}

interface RepairedStabilityShape {
  verdict?: string;
  negativeExpectancyCount?: number;
  lowProfitFactorCount?: number;
  highRebateDependencyCount?: number;
  reasons?: string[];
}

interface RepairedEligibilityShape {
  eligibleForExpandedPaperReplay?: boolean;
}

interface RepairedPromotionShape {
  replayEvidencePresent?: boolean;
  verdict?: string;
  reasons?: string[];
}

interface V3NoTradeAuditShape {
  totalOpportunities?: number;
  noTradeCount?: number;
  noTradeRate?: number;
  verdict?: string;
}

interface V3ChurnRiskShape {
  churnRiskLevel?: string;
  verdict?: string;
}

interface V3RobustnessShape {
  verdict?: string;
  totalScore?: number;
  reasons?: string[];
}

interface V3PromotionShape {
  replayEvidencePresent?: boolean;
  verdict?: string;
  reasons?: string[];
}

interface Phase20ReauditShape {
  verdict?: string;
  stability?: { verdict?: string };
  regime?: { verdict?: string };
  robustness?: { verdict?: string };
  eligibility?: { eligibleForExpandedPaperReplay?: boolean };
  promotion?: { verdict?: string };
}

interface Phase30AProfitFactorIntegrityShape {
  verdict?: string;
  denominatorObserved?: boolean;
  scope?: string;
  warnings?: string[];
  blockingReasons?: string[];
}

interface Phase30AAccountingIntegrityShape {
  verdict?: string;
  blockedIssueCount?: number;
  issueCount?: number;
}

interface Phase30AStaleArtifactsShape {
  staleCount?: number;
  artifacts?: Array<{ artifactPath?: string; status?: string; replacementArtifact?: string }>;
}

interface Phase30ACorrectedRobustnessShape {
  verdict?: string;
  reasons?: string[];
  totalScore?: number;
}

interface Phase30ACorrectedPromotionShape {
  maxAllowedStage?: string;
  testnetAllowed?: boolean;
  liveAllowed?: boolean;
  apiAllowed?: boolean;
  reasons?: string[];
}

interface Phase30ALocalEngineeringClosureShape {
  npmAvailable?: boolean;
  frontendBuildVerified?: boolean;
  frontendDevVerified?: boolean;
  verdict?: string;
}

interface Phase31LossDenominatorValidationShape {
  verdict?: string;
  stressOnly?: boolean;
  primaryReplayDenominatorObserved?: boolean;
  stressProfitFactorIntegrity?: {
    denominatorObserved?: boolean;
    verdict?: string;
  };
  noLiveExecution?: boolean;
}

interface Phase32ExpandedOosPrimaryReplayShape {
  verdict?: string;
  cycleCount?: number;
  losingCycleCount?: number;
  expandedMonths?: string[];
  profitFactorIntegrity?: {
    denominatorObserved?: boolean;
    verdict?: string;
  };
  noLiveExecution?: boolean;
}

interface Phase33CandidateLossDenominatorDiagnosticShape {
  candidateCount?: number;
  acceptedCount?: number;
  candidateLossCount?: number;
  acceptedLossCount?: number;
  gateInterpretation?: string;
  candidateProfitFactorIntegrity?: { denominatorObserved?: boolean };
  acceptedProfitFactorIntegrity?: { denominatorObserved?: boolean };
  noLiveExecution?: boolean;
}

interface Phase34BorderlineAcceptedCycleProbeShape {
  candidateCount?: number;
  baselineAcceptedCount?: number;
  firstLossDenominatorPolicyId?: string | null;
  structuralFinding?: string;
  probeResults?: Array<{
    policyId?: string;
    losingCount?: number;
    noRebateSurvivalViolationCount?: number;
    profitFactorIntegrity?: { denominatorObserved?: boolean };
    verdict?: string;
  }>;
  verdict?: string;
  noLiveExecution?: boolean;
}

interface Phase35OutcomeLeakageAuditShape {
  outcomeLeakageDetected?: boolean;
  correctedInterpretation?: string;
  correctedPromotion?: {
    maxAllowedStage?: string;
    apiAllowed?: boolean;
    testnetAllowed?: boolean;
    liveAllowed?: boolean;
  };
  legacyOutcomeFiltered?: { cycleCount?: number; losingCycleCount?: number; profitFactorNet?: number | null };
  leakageFreePreTrade?: { cycleCount?: number; losingCycleCount?: number; profitFactorNet?: number | null; expectancyNet?: number };
  noLiveExecution?: boolean;
}

interface Phase36LeakageFreeRelativeValueShape {
  selectedCycleCount?: number;
  selectedLossCount?: number;
  verdict?: string;
  preTradeOnlyChecks?: {
    usesRealizedPnlForSelection?: boolean;
    usesOutcomeFieldsForSelection?: boolean;
  };
  researchChecks?: {
    hasLossDenominator?: boolean;
    expectancyPositive?: boolean;
    profitFactorAboveOne?: boolean;
    noRebateNetPositive?: boolean;
    sampleLargeEnough?: boolean;
    rebateDependencyAcceptable?: boolean;
    churnAcceptable?: boolean;
  };
  promotion?: {
    maxAllowedStage?: string;
    apiAllowed?: boolean;
    testnetAllowed?: boolean;
    liveAllowed?: boolean;
  };
  noLiveExecution?: boolean;
}

interface Phase37LeakageFreePolicyGridShape {
  bestNonRebateDependentPolicy?: {
    cycleCount?: number;
    passesMinimumSample?: boolean;
    passesRebateContribution?: boolean;
  } | null;
  conclusion?: string;
  verdict?: string;
  noLiveExecution?: boolean;
}

interface Phase38ExpandedLeakageFreeOosValidationShape {
  selectedCycleCount?: number;
  selectedLossCount?: number;
  selectedMonthCount?: number;
  conclusion?: string;
  verdict?: string;
  validationChecks?: {
    preTradeOnlySelection?: boolean;
    hasLossDenominator?: boolean;
    sampleLargeEnough?: boolean;
    monthCoverageEnough?: boolean;
    profitFactorAboveOne?: boolean;
    noRebateNetPositive?: boolean;
    rebateContributionAcceptable?: boolean;
  };
  promotion?: {
    maxAllowedStage?: string;
    apiAllowed?: boolean;
    testnetAllowed?: boolean;
    liveAllowed?: boolean;
  };
  noLiveExecution?: boolean;
}

function readJson<T>(path: string, checkedFiles: string[], warnings: string[]): T | null {
  if (!existsSync(path)) return null;
  checkedFiles.push(path);
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    warnings.push(`invalid_json:${path}`);
    return null;
  }
}

function collectReportFiles(root: string): string[] {
  const files: string[] = [];
  for (const folder of ["reports", "batch_reports", "tca_reports", "replay_exports", "exports", "portfolio_dossiers", "strategy_lab_dossiers", "candidate_rankings"]) {
    const dir = join(root, folder);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (path.endsWith(".md") || path.endsWith(".json")) files.push(path);
    }
  }
  return files;
}

function includesProhibitedRecommendation(text: string): boolean {
  return /\b(BUY|SELL|GO LIVE|AUTO TRADE)\b/.test(text);
}

function auditDossierPromotion(jsonPath: string, blocked: string[]): void {
  const parsed = JSON.parse(readFileSync(jsonPath, "utf8")) as {
    datasetManifest?: DatasetManifest;
    promotionDecision?: Parameters<typeof auditPromotionDecision>[0]["decision"];
    walkForwardReport?: { windows?: unknown[] };
    tcaReport?: { verdict?: string; costFragility?: string };
    advancedCostScenarios?: unknown[];
    rebateSensitivityReport?: unknown;
    slippageSensitivityReport?: unknown;
    artifactManifest?: { artifacts?: unknown[] };
    safetyStatus?: { status?: string };
  };
  if (!parsed.datasetManifest || !parsed.promotionDecision) return;
  const audit = auditPromotionDecision({
    manifest: parsed.datasetManifest,
    decision: parsed.promotionDecision,
    hasOOS: Boolean(parsed.walkForwardReport?.windows?.length),
    hasWalkForward: Boolean(parsed.walkForwardReport),
    hasTCA: Boolean(parsed.tcaReport),
    hasCostStress: Boolean(parsed.advancedCostScenarios?.length),
    hasRebateSensitivity: Boolean(parsed.rebateSensitivityReport),
    hasSlippageSensitivity: Boolean(parsed.slippageSensitivityReport),
    hasArtifact: Boolean(parsed.artifactManifest?.artifacts?.length),
    hasSafetyPass: parsed.safetyStatus?.status === "SYSTEM SAFE",
    tcaFragile: parsed.tcaReport?.costFragility === "fragile",
    rebateDependencyHigh: false
  });
  if (audit.verdict === "BLOCKED") blocked.push(`promotion_level_exceeds_cap:${jsonPath}`);
}

function normalizeAuditInput(input: string | { root?: string; userOfflineRoot?: string } | undefined): { root: string; userOfflineRoot: string } {
  if (typeof input === "string") return { root: input, userOfflineRoot: "data/user_offline" };
  return { root: input?.root ?? "data/research", userOfflineRoot: input?.userOfflineRoot ?? "data/user_offline" };
}

export function runResearchAudit(input?: string | { root?: string; userOfflineRoot?: string }): ResearchAuditReport {
  const { root, userOfflineRoot } = normalizeAuditInput(input);
  const checkedFiles: string[] = [];
  const warnings: string[] = [];
  const blocked: string[] = [];
  const safetyScan = scanForForbiddenExecutionPaths(".");
  if (safetyScan.status !== "PASS") blocked.push(`safety_scan_not_pass:${safetyScan.status}`);

  const datasetStore = readJson<DatasetStore>(join(root, "datasets.json"), checkedFiles, warnings);
  if (datasetStore && !Array.isArray(datasetStore.manifests)) blocked.push("datasets_manifest_shape_invalid");
  for (const manifest of datasetStore?.manifests ?? []) {
    if (manifest.sourceType === "synthetic" && manifest.promotionCap !== "L3_WALK_FORWARD_PASS") blocked.push(`synthetic_promoted_too_high:${manifest.datasetId}`);
    if (manifest.sourceType === "user_offline" && manifest.provenanceStatus !== "valid" && manifest.promotionCap !== "L3_WALK_FORWARD_PASS") {
      blocked.push(`offline_weak_provenance_promoted_too_high:${manifest.datasetId}`);
    }
  }

  const experiments = readJson<ExperimentRegistryStore>(join(root, "experiments.json"), checkedFiles, warnings);
  if (experiments && !Array.isArray(experiments.experiments)) blocked.push("experiments_shape_invalid");

  const strategies = readJson<StrategyVersionStore>(join(root, "strategy_versions.json"), checkedFiles, warnings);
  if (strategies && !Array.isArray(strategies.versions)) blocked.push("strategy_versions_shape_invalid");

  if (existsSync(root)) {
    const localBuild = readJson<LocalBuildStore>(join(root, "local_build_verification.json"), checkedFiles, warnings);
    if (!localBuild) warnings.push("local_build_verification_missing");
    else if (!Array.isArray(localBuild.records)) blocked.push("local_build_verification_shape_invalid");
  }

  const artifactIndex = readJson<ArtifactManifestIndex>(join(root, "artifacts_manifest.json"), checkedFiles, warnings);
  if (artifactIndex) {
    if (!Array.isArray(artifactIndex.artifacts)) blocked.push("artifact_manifest_shape_invalid");
    for (const artifact of artifactIndex.artifacts ?? []) {
      if (!existsSync(artifact.path)) warnings.push(`missing_artifact:${artifact.path}`);
      else if (computeArtifactHash(readFileSync(artifact.path)) !== artifact.sha256) blocked.push(`artifact_hash_mismatch:${artifact.path}`);
    }
  }

  const klineWorkspace = validateKlineWorkspace(".");
  checkedFiles.push("kline_workspace");
  if (klineWorkspace.verdict !== "pass") warnings.push("kline_workspace_incomplete");
  const isolation = buildKlineIsolationReport(".");
  if (isolation.verdict === "blocked") blocked.push(...isolation.blockingReasons);
  else warnings.push(...isolation.warnings);
  const klinePaths = getKlineWorkspacePaths(".");
  const sourceStorePath = join(klinePaths.indexesDir, "public_data_sources.json");
  const sourceStore = readJson<PublicDataSourceStore>(sourceStorePath, checkedFiles, warnings);
  if (!sourceStore) warnings.push("public_data_source_registry_missing");
  else {
    for (const source of sourceStore.sources ?? []) {
      const sourceValidation = validateDataSourceForHermes(source);
      if (sourceValidation.verdict === "rejected") blocked.push(`public_data_source_rejected:${source.sourceId}`);
      if (sourceValidation.verdict === "watch") warnings.push(`public_data_source_watch:${source.sourceId}`);
    }
  }
  const downloaderSafety = scanDownloaderSource("src/lib/publicBinanceKlineDownloader.ts");
  checkedFiles.push("src/lib/publicBinanceKlineDownloader.ts");
  if (downloaderSafety.verdict === "blocked") blocked.push("public_downloader_safety_blocked");
  if (downloaderSafety.verdict === "warning") warnings.push("public_downloader_safety_warning");
  const downloadedStore = readJson<DownloadedDatasetManifestStore>(join(klinePaths.manifestsDir, "dataset_manifests", "downloaded_datasets.json"), checkedFiles, warnings);
  if (!downloadedStore) warnings.push("downloaded_dataset_manifest_missing");
  else {
    for (const manifest of downloadedStore.manifests ?? []) {
      const verification = verifyDownloadedDatasetManifest(manifest);
      if (verification.verdict === "blocked") blocked.push(`downloaded_dataset_manifest_invalid:${manifest.datasetId}:${verification.reasons.join(",")}`);
      if (!manifest.noApiKeyUsed || !manifest.noAccountData || !manifest.noOrderData) blocked.push(`public_dataset_boundary_flags_invalid:${manifest.datasetId}`);
    }
  }
  const normalizedReports = buildUserOfflineIntakeReport(klinePaths.normalizedDir);
  const klineReadyDatasetCount = normalizedReports.filter((report) => report.readyForTrial).length;
  for (const report of normalizedReports) {
    checkedFiles.push(report.csvPath);
    if (report.metaExists) checkedFiles.push(report.metaPath);
    if (report.readyForTrial && !existsSync(klinePaths.dossiersDir)) warnings.push(`public_dataset_ready_without_strategy_lab:${report.filename}`);
  }
  const klineDossierFiles = existsSync(klinePaths.dossiersDir) ? readdirSync(klinePaths.dossiersDir).filter((file) => file.endsWith(".md") || file.endsWith(".json")).map((file) => join(klinePaths.dossiersDir, file)) : [];
  for (const dossierPath of klineDossierFiles) {
    checkedFiles.push(dossierPath);
    const text = readFileSync(dossierPath, "utf8");
    if (includesProhibitedRecommendation(text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(text)) blocked.push(`prohibited_recommendation_term:${dossierPath}`);
  }
  const klineStrategyLabIndex = readJson<StrategyLabResultIndex>(join(klinePaths.indexesDir, "strategy_lab_result_index.json"), checkedFiles, warnings);
  if (klineReadyDatasetCount > 0 && (!klineStrategyLabIndex || klineStrategyLabIndex.runCount === 0)) warnings.push("public_kline_ready_without_strategy_lab_run");
  if (klineStrategyLabIndex?.warnings?.some((warning) => warning.includes("missing"))) blocked.push("kline_strategy_lab_index_missing_artifacts");
  if (!readJson<unknown>(join(klinePaths.indexesDir, "kline_workspace_dataset_catalog.json"), checkedFiles, warnings)) warnings.push("kline_workspace_dataset_catalog_missing");
  if (!readJson<unknown>(join(klinePaths.indexesDir, "kline_coverage_matrix.json"), checkedFiles, warnings)) warnings.push("kline_coverage_matrix_missing");
  if (!readJson<unknown>(join(klinePaths.indexesDir, "kline_dataset_version_locks.json"), checkedFiles, warnings)) warnings.push("kline_dataset_version_locks_missing");
  if (!readJson<unknown>(join(klinePaths.indexesDir, "strategy_robustness_public_klines.json"), checkedFiles, warnings)) warnings.push("public_kline_robustness_missing");
  const paperReplayEligibility = readJson<PaperReplayEligibilityShape>(join(klinePaths.indexesDir, "paper_replay_eligibility_gate.json"), checkedFiles, warnings);
  if (!paperReplayEligibility) warnings.push("paper_replay_eligibility_gate_missing");
  const staleLegacy = readJson<StaleLegacyMetricsStore>(join(klinePaths.indexesDir, "stale_legacy_metrics.json"), checkedFiles, warnings);
  if (!staleLegacy) warnings.push("phase15_single_account_artifacts_not_marked_stale");
  else if (!Array.isArray(staleLegacy.metrics)) blocked.push("stale_legacy_metrics_shape_invalid");

  const dualDossierMarkdownPath = join(klinePaths.dossiersDir, "dual_account_hedge_dossier.md");
  const dualDossierJsonPath = join(klinePaths.dossiersDir, "dual_account_hedge_dossier.json");
  if (!existsSync(dualDossierMarkdownPath) || !existsSync(dualDossierJsonPath)) {
    warnings.push("dual_account_hedge_dossier_missing");
  } else {
    checkedFiles.push(dualDossierMarkdownPath, dualDossierJsonPath);
    const markdown = readFileSync(dualDossierMarkdownPath, "utf8");
    const dossierValidation = validateDualAccountHedgeDossier(markdown);
    if (dossierValidation.verdict === "blocked") blocked.push(`dual_account_dossier_invalid:${[...dossierValidation.missingSections, ...dossierValidation.forbiddenWordsFound].join(",")}`);
    const parsed = JSON.parse(readFileSync(dualDossierJsonPath, "utf8")) as DualAccountHedgeDossierShape;
    if (parsed.primaryEvaluationUnit !== "HedgeCycle") blocked.push("dual_account_dossier_missing_hedge_cycle_primary_unit");
    if (parsed.singleLegMetricsStatus !== "diagnostic_only") blocked.push("dual_account_dossier_single_leg_not_diagnostic");
    if (parsed.noLiveExecution !== true) blocked.push("dual_account_dossier_live_boundary_missing");
    if (!parsed.hedgeCycleMetrics || !("hedgeCycleProfitFactorNet" in parsed.hedgeCycleMetrics)) blocked.push("dual_account_dossier_missing_hedge_cycle_profit_factor_net");
    if (!parsed.promotionDecision?.maxAllowedStage) blocked.push("dual_account_dossier_missing_promotion_gate");
  }
  if (paperReplayEligibility?.eligibleForPaperReplay && !existsSync(dualDossierJsonPath)) blocked.push("paper_replay_eligible_without_dual_account_replay");
  const dualReplayIndex = readJson<DualAccountReplayIndexShape>(join(klinePaths.indexesDir, "dual_account_replay_index.json"), checkedFiles, warnings);
  if (!dualReplayIndex) {
    if (existsSync(dualDossierJsonPath)) warnings.push("dual_account_replay_index_missing");
  } else {
    if ((dualReplayIndex.replayCount ?? 0) > 0 && (dualReplayIndex.hedgeCycleJournalCount ?? 0) === 0) blocked.push("dual_replay_hedge_cycle_journal_missing");
    if ((dualReplayIndex.replayCount ?? 0) > 0 && (dualReplayIndex.equityCurveCount ?? 0) === 0) blocked.push("dual_replay_combined_equity_missing");
    if ((dualReplayIndex.replayCount ?? 0) > 0 && (dualReplayIndex.exposureSeriesCount ?? 0) === 0) blocked.push("dual_replay_exposure_series_missing");
    if ((dualReplayIndex.replayCount ?? 0) > 0 && (dualReplayIndex.mismatchEventCount ?? 0) === 0) blocked.push("dual_replay_mismatch_event_audit_missing");
    if (dualReplayIndex.verdict === "blocked") blocked.push("dual_account_replay_index_blocked");
  }
  const dualStability = readJson<{ verdict?: string }>(join(klinePaths.indexesDir, "hedge_cycle_stability_audit.json"), checkedFiles, warnings);
  if (!dualStability) warnings.push("hedge_cycle_stability_audit_missing");
  const dualRegime = readJson<{ verdict?: string }>(join(klinePaths.indexesDir, "hedge_cycle_regime_audit.json"), checkedFiles, warnings);
  if (!dualRegime) warnings.push("hedge_cycle_regime_audit_missing");
  const dualTimeframe = readJson<{ verdict?: string }>(join(klinePaths.indexesDir, "hedge_cycle_timeframe_consistency.json"), checkedFiles, warnings);
  if (!dualTimeframe) warnings.push("hedge_cycle_timeframe_consistency_missing");
  if (!readJson<unknown>(join(klinePaths.indexesDir, "dual_account_robustness_score.json"), checkedFiles, warnings)) warnings.push("dual_account_robustness_missing");
  const dualEligibility = readJson<DualAccountEligibilityShape>(join(klinePaths.indexesDir, "dual_account_paper_replay_eligibility.json"), checkedFiles, warnings);
  if (!dualEligibility) warnings.push("dual_account_paper_replay_eligibility_missing");
  else if (dualEligibility.eligibleForExpandedPaperReplay && (dualRegime?.verdict !== "pass" || dualStability?.verdict !== "pass")) blocked.push("dual_paper_replay_eligible_despite_failed_stability_or_regime");
  const hedgeReranking = readJson<HedgeCandidateRerankingShape>(join(klinePaths.indexesDir, "hedge_candidate_reranking.json"), checkedFiles, warnings);
  if (!hedgeReranking) warnings.push("hedge_candidate_reranking_missing");
  else if (hedgeReranking.candidates?.some((candidate) => candidate.primaryMetric !== "hedge_cycle")) blocked.push("hedge_candidate_reranking_non_hedge_cycle_primary");
  if (!readJson<unknown>(join(klinePaths.indexesDir, "dual_account_promotion_reevaluation.json"), checkedFiles, warnings)) warnings.push("dual_account_promotion_reevaluation_missing");
  const dualPortfolioMarkdown = join(klinePaths.dossiersDir, "dual_account_portfolio_dossier.md");
  const dualPortfolioJson = join(klinePaths.dossiersDir, "dual_account_portfolio_dossier.json");
  if (!existsSync(dualPortfolioMarkdown) || !existsSync(dualPortfolioJson)) warnings.push("dual_account_portfolio_dossier_missing");
  else checkedFiles.push(dualPortfolioMarkdown, dualPortfolioJson);

  const repairedReplayIndex = readJson<DualAccountReplayIndexShape>(join(klinePaths.indexesDir, "repaired_dual_account_replay_index.json"), checkedFiles, warnings);
  const repairedStability = readJson<RepairedStabilityShape>(join(klinePaths.indexesDir, "repaired_hedge_cycle_stability_audit.json"), checkedFiles, warnings);
  const repairedRegime = readJson<{ verdict?: string; blockedRegimes?: string[] }>(join(klinePaths.indexesDir, "repaired_hedge_cycle_regime_audit.json"), checkedFiles, warnings);
  const repairedTimeframe = readJson<{ verdict?: string }>(join(klinePaths.indexesDir, "repaired_hedge_cycle_timeframe_consistency.json"), checkedFiles, warnings);
  const repairedRobustness = readJson<{ verdict?: string; reasons?: string[] }>(join(klinePaths.indexesDir, "repaired_dual_account_robustness_score.json"), checkedFiles, warnings);
  const repairedEligibility = readJson<RepairedEligibilityShape>(join(klinePaths.indexesDir, "repaired_dual_account_paper_replay_eligibility.json"), checkedFiles, warnings);
  const repairedRanking = readJson<HedgeCandidateRerankingShape>(join(klinePaths.indexesDir, "repaired_hedge_candidate_ranking.json"), checkedFiles, warnings);
  const repairedPromotion = readJson<RepairedPromotionShape>(join(klinePaths.indexesDir, "repaired_dual_account_promotion.json"), checkedFiles, warnings);
  const repairDossierMarkdown = join(klinePaths.dossiersDir, "dual_account_repair_dossier.md");
  const repairDossierJson = join(klinePaths.dossiersDir, "dual_account_repair_dossier.json");
  const phase17Failed = dualStability?.verdict === "reject" || dualRegime?.verdict === "reject";
  if (phase17Failed && !existsSync(repairDossierMarkdown)) warnings.push("phase17_failed_but_no_repair_dossier");
  if ((repairedReplayIndex?.replayCount ?? 0) === 0 && repairedRanking) warnings.push("repaired_candidates_not_replayed");
  if ((repairedReplayIndex?.replayCount ?? 0) > 0 && (repairedReplayIndex?.hedgeCycleJournalCount ?? 0) === 0) blocked.push("repaired_replay_hedge_cycle_journal_missing");
  if (repairedRanking && repairedRanking.primaryMetric !== "hedge_cycle") blocked.push("repaired_ranking_non_hedge_cycle_primary");
  if (repairedPromotion && repairedPromotion.replayEvidencePresent === false) blocked.push("repaired_promotion_ignores_dual_account_replay");
  if (repairedEligibility?.eligibleForExpandedPaperReplay && (repairedStability?.verdict === "reject" || repairedRegime?.verdict === "reject")) blocked.push("repaired_eligibility_true_despite_failed_stability_or_regime");
  if (existsSync(repairDossierMarkdown) && existsSync(repairDossierJson)) {
    checkedFiles.push(repairDossierMarkdown, repairDossierJson);
    const repairText = readFileSync(repairDossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(repairText) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(repairText)) blocked.push(`repair_dossier_forbidden_words:${repairDossierMarkdown}`);
  } else if (repairedReplayIndex || repairedRanking || repairedPromotion) {
    blocked.push("repaired_dossier_missing");
  }
  if (repairedStability) {
    if ((repairedStability.negativeExpectancyCount ?? 0) > 0) warnings.push("repaired_expectancy_still_negative");
    if ((repairedStability.lowProfitFactorCount ?? 0) > 0) warnings.push("repaired_profit_factor_still_below_one");
    if ((repairedStability.highRebateDependencyCount ?? 0) > 0) warnings.push("repaired_rebate_dependency_remains_high");
  }
  if (repairedRegime?.blockedRegimes?.includes("failed_breakout")) warnings.push("repaired_failed_breakout_still_blocked");
  if (repairedTimeframe?.verdict === "needs_more_data") warnings.push("repaired_timeframe_needs_more_data");
  if (repairedRobustness?.verdict === "research_only") warnings.push("repaired_robustness_research_only");
  if (repairedPromotion?.verdict === "research_only") warnings.push("repaired_promotion_research_only");

  const v3ReplayIndex = readJson<DualAccountReplayIndexShape>(join(klinePaths.indexesDir, "v3_dual_account_replay_index.json"), checkedFiles, warnings);
  const v3Stability = readJson<RepairedStabilityShape>(join(klinePaths.indexesDir, "v3_hedge_cycle_stability_audit.json"), checkedFiles, warnings);
  const v3Regime = readJson<{ verdict?: string; blockedRegimes?: string[] }>(join(klinePaths.indexesDir, "v3_hedge_cycle_regime_audit.json"), checkedFiles, warnings);
  const v3Timeframe = readJson<{ verdict?: string }>(join(klinePaths.indexesDir, "v3_hedge_cycle_timeframe_consistency.json"), checkedFiles, warnings);
  const v3Robustness = readJson<V3RobustnessShape>(join(klinePaths.indexesDir, "v3_dual_account_robustness_score.json"), checkedFiles, warnings);
  const v3Eligibility = readJson<RepairedEligibilityShape>(join(klinePaths.indexesDir, "v3_dual_account_paper_replay_eligibility.json"), checkedFiles, warnings);
  const v3Promotion = readJson<V3PromotionShape>(join(klinePaths.indexesDir, "v3_dual_account_promotion.json"), checkedFiles, warnings);
  const v3Ranking = readJson<HedgeCandidateRerankingShape>(join(klinePaths.indexesDir, "v3_hedge_candidate_ranking.json"), checkedFiles, warnings);
  const v3NoTradeAudit = readJson<V3NoTradeAuditShape>(join(klinePaths.indexesDir, "no_trade_opportunity_audit.json"), checkedFiles, warnings);
  const v3ChurnRisk = readJson<V3ChurnRiskShape>(join(klinePaths.indexesDir, "v3_churn_risk_report.json"), checkedFiles, warnings);
  const v3QualityScore = readJson<{ scoreCount?: number }>(join(klinePaths.indexesDir, "v3_quality_score_report.json"), checkedFiles, warnings);
  const v3DossierMarkdown = join(klinePaths.dossiersDir, "phase19_strategy_redesign_dossier.md");
  const v3DossierJson = join(klinePaths.dossiersDir, "phase19_strategy_redesign_dossier.json");
  if (!v3ReplayIndex) warnings.push("v3_replay_not_run");
  if (!v3NoTradeAudit) warnings.push("no_trade_audit_missing");
  else if ((v3NoTradeAudit.noTradeCount ?? 0) > 0 && (v3NoTradeAudit.totalOpportunities ?? 0) === 0) blocked.push("no_trade_used_without_audit");
  if (!v3ChurnRisk) warnings.push("churn_risk_report_missing");
  if (!v3QualityScore) warnings.push("v3_quality_score_report_missing");
  if (v3Ranking && v3Ranking.primaryMetric !== "hedge_cycle") blocked.push("v3_ranking_non_hedge_cycle_primary");
  if (v3Eligibility?.eligibleForExpandedPaperReplay && (v3Stability?.verdict === "reject" || v3Regime?.verdict === "reject")) blocked.push("v3_eligibility_true_despite_failed_stability_or_regime");
  if (v3Promotion?.verdict && v3Promotion.verdict !== "research_only" && (v3Stability?.highRebateDependencyCount ?? 0) > 0) blocked.push("v3_rebate_dependency_high_but_promotion_upgraded");
  if (v3ReplayIndex && (!existsSync(v3DossierMarkdown) || !existsSync(v3DossierJson))) blocked.push("v3_dossier_missing");
  if (existsSync(v3DossierMarkdown) && existsSync(v3DossierJson)) {
    checkedFiles.push(v3DossierMarkdown, v3DossierJson);
    const v3Text = readFileSync(v3DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(v3Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(v3Text)) blocked.push(`v3_dossier_forbidden_words:${v3DossierMarkdown}`);
  }
  if (v3Regime?.blockedRegimes?.includes("failed_breakout")) warnings.push("v3_failed_breakout_still_blocked");
  if (v3Robustness?.verdict === "research_only") warnings.push("v3_robustness_still_research_only");
  if ((v3ReplayIndex?.replayCount ?? 0) > 0 && (v3ReplayIndex?.replayCount ?? 0) < 4) warnings.push("v3_sample_size_too_low");
  if (v3NoTradeAudit?.verdict === "insufficient_opportunities" || v3NoTradeAudit?.verdict === "overfiltered") warnings.push(`v3_no_trade_audit_${v3NoTradeAudit.verdict}`);
  if (v3ChurnRisk?.verdict === "reject") warnings.push("v3_churn_risk_reject");
  if (v3Promotion?.verdict === "research_only") warnings.push("v3_promotion_research_only");
  if (!existsSync(join(klinePaths.indexesDir, "phase28_human_review_report.json"))) warnings.push("human_review_missing");

  const phase20ReplayIndex = readJson<DualAccountReplayIndexShape>(join(klinePaths.indexesDir, "phase20_dual_account_replay_index.json"), checkedFiles, warnings);
  const phase20Reaudit = readJson<Phase20ReauditShape>(join(klinePaths.indexesDir, "phase20_research_pass_reaudit.json"), checkedFiles, warnings);
  const phase20NoTrade = readJson<V3NoTradeAuditShape>(join(klinePaths.indexesDir, "phase20_no_trade_opportunity_audit.json"), checkedFiles, warnings);
  const phase20Churn = readJson<V3ChurnRiskShape>(join(klinePaths.indexesDir, "phase20_churn_risk_report.json"), checkedFiles, warnings);
  const phase20DossierMarkdown = join(klinePaths.dossiersDir, "phase20_research_pass_dossier.md");
  const phase20DossierJson = join(klinePaths.dossiersDir, "phase20_research_pass_dossier.json");
  if (!phase20ReplayIndex) warnings.push("phase20_research_pass_replay_not_run");
  if (!phase20Reaudit) warnings.push("phase20_research_pass_reaudit_missing");
  if (!phase20NoTrade) warnings.push("phase20_no_trade_audit_missing");
  if (!phase20Churn) warnings.push("phase20_churn_report_missing");
  if (phase20ReplayIndex && (!existsSync(phase20DossierMarkdown) || !existsSync(phase20DossierJson))) blocked.push("phase20_research_pass_dossier_missing");
  if (existsSync(phase20DossierMarkdown) && existsSync(phase20DossierJson)) {
    checkedFiles.push(phase20DossierMarkdown, phase20DossierJson);
    const phase20Text = readFileSync(phase20DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase20Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase20Text)) blocked.push(`phase20_dossier_forbidden_words:${phase20DossierMarkdown}`);
  }
  if (phase20Reaudit?.stability?.verdict === "reject") warnings.push("phase20_stability_still_reject");
  if (phase20Reaudit?.regime?.verdict === "reject") warnings.push("phase20_regime_still_reject");
  if (phase20Reaudit?.robustness?.verdict === "research_only") warnings.push("phase20_robustness_research_only");
  if (phase20Reaudit?.promotion?.verdict === "research_only") warnings.push("phase20_promotion_research_only");
  if (phase20Reaudit?.eligibility?.eligibleForExpandedPaperReplay && (phase20Reaudit.stability?.verdict === "reject" || phase20Reaudit.regime?.verdict === "reject")) blocked.push("phase20_eligibility_true_despite_failed_stability_or_regime");
  if (phase20Churn?.verdict === "reject") warnings.push("phase20_churn_risk_reject");

  const phase21Plan = readJson<{ items?: unknown[] }>(join(klinePaths.indexesDir, "phase21_expanded_public_kline_download_plan.json"), checkedFiles, warnings);
  const phase21ReplayIndex = readJson<DualAccountReplayIndexShape>(join(klinePaths.indexesDir, "phase21_dual_account_replay_index.json"), checkedFiles, warnings);
  const phase21Report = readJson<Phase20ReauditShape & { replayIndex?: DualAccountReplayIndexShape; noTradeAudit?: V3NoTradeAuditShape; churnRiskAudit?: V3ChurnRiskShape; blockingReasons?: string[] }>(join(klinePaths.indexesDir, "phase21_expanded_paper_replay_report.json"), checkedFiles, warnings);
  const phase21Stability = readJson<RepairedStabilityShape>(join(klinePaths.indexesDir, "phase21_expanded_stability.json"), checkedFiles, warnings);
  const phase21Regime = readJson<{ verdict?: string; blockedRegimes?: string[] }>(join(klinePaths.indexesDir, "phase21_expanded_regime.json"), checkedFiles, warnings);
  const phase21Timeframe = readJson<{ verdict?: string }>(join(klinePaths.indexesDir, "phase21_expanded_timeframe.json"), checkedFiles, warnings);
  const phase21Robustness = readJson<V3RobustnessShape>(join(klinePaths.indexesDir, "phase21_expanded_robustness.json"), checkedFiles, warnings);
  const phase21Eligibility = readJson<RepairedEligibilityShape>(join(klinePaths.indexesDir, "phase21_expanded_paper_replay_eligibility.json"), checkedFiles, warnings);
  const phase21Promotion = readJson<V3PromotionShape>(join(klinePaths.indexesDir, "phase21_expanded_promotion.json"), checkedFiles, warnings);
  const phase21NoTrade = readJson<V3NoTradeAuditShape>(join(klinePaths.indexesDir, "phase21_no_trade_audit.json"), checkedFiles, warnings);
  const phase21Churn = readJson<V3ChurnRiskShape>(join(klinePaths.indexesDir, "phase21_churn_risk_audit.json"), checkedFiles, warnings);
  const phase21Rebate = readJson<unknown[]>(join(klinePaths.indexesDir, "phase21_rebate_dependency_audit.json"), checkedFiles, warnings);
  const phase21DossierMarkdown = join(klinePaths.dossiersDir, "phase21_expanded_paper_replay_dossier.md");
  const phase21DossierJson = join(klinePaths.dossiersDir, "phase21_expanded_paper_replay_dossier.json");
  if (!phase21Plan) warnings.push("phase21_expanded_download_plan_missing");
  else if (!Array.isArray(phase21Plan.items) || phase21Plan.items.length === 0) blocked.push("phase21_download_plan_shape_invalid");
  if (!phase21ReplayIndex) warnings.push("phase21_expanded_replay_not_run");
  else {
    if ((phase21ReplayIndex.replayCount ?? 0) > 0 && (phase21ReplayIndex.hedgeCycleJournalCount ?? 0) === 0) blocked.push("phase21_hedge_cycle_journal_missing");
    if ((phase21ReplayIndex.replayCount ?? 0) > 0 && (phase21ReplayIndex.equityCurveCount ?? 0) === 0) blocked.push("phase21_combined_equity_missing");
    if ((phase21ReplayIndex.replayCount ?? 0) > 0 && (phase21ReplayIndex.exposureSeriesCount ?? 0) === 0) blocked.push("phase21_exposure_series_missing");
    if ((phase21ReplayIndex.replayCount ?? 0) > 0 && (phase21ReplayIndex.mismatchEventCount ?? 0) === 0) blocked.push("phase21_mismatch_events_missing");
  }
  if (!phase21Report) warnings.push("phase21_expanded_reaudit_missing");
  if (!phase21NoTrade) warnings.push("phase21_no_trade_audit_missing");
  if (!phase21Churn) warnings.push("phase21_churn_audit_missing");
  if (!phase21Rebate) warnings.push("phase21_rebate_dependency_audit_missing");
  if (phase21ReplayIndex && (!existsSync(phase21DossierMarkdown) || !existsSync(phase21DossierJson))) blocked.push("phase21_expanded_dossier_missing");
  if (existsSync(phase21DossierMarkdown) && existsSync(phase21DossierJson)) {
    checkedFiles.push(phase21DossierMarkdown, phase21DossierJson);
    const phase21Text = readFileSync(phase21DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase21Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase21Text)) blocked.push(`phase21_dossier_forbidden_words:${phase21DossierMarkdown}`);
  }
  if (phase21Eligibility?.eligibleForExpandedPaperReplay && (phase21Stability?.verdict === "reject" || phase21Regime?.verdict === "reject")) blocked.push("phase21_eligibility_true_despite_failed_stability_or_regime");
  if (phase21Report?.blockingReasons && phase21Report.blockingReasons.length > 0) blocked.push(`phase21_blocking_reasons:${phase21Report.blockingReasons.join(",")}`);
  if (phase21Stability?.verdict === "reject") warnings.push("phase21_stability_reject");
  if (phase21Regime?.verdict === "reject") warnings.push("phase21_regime_reject");
  if (phase21Timeframe?.verdict === "needs_more_data") warnings.push("phase21_timeframe_needs_more_data");
  if (phase21Robustness?.verdict === "research_only") warnings.push("phase21_robustness_research_only");
  if (phase21Promotion?.verdict === "research_only") warnings.push("phase21_promotion_research_only");
  if (phase21Churn?.verdict === "reject" || phase21Report?.churnRiskAudit?.verdict === "reject") warnings.push("phase21_churn_risk_reject");
  if (phase21NoTrade?.verdict === "insufficient_opportunities" || phase21Report?.noTradeAudit?.verdict === "insufficient_opportunities") warnings.push("phase21_no_trade_insufficient_opportunities");

  const allowedHumanReviewConclusions = ["approved_for_more_research", "needs_more_data", "rejected"];
  const phase22Items = readJson<{ items?: Array<{ checkId?: string; decision?: string }> }>(join(klinePaths.indexesDir, "human_review_items.json"), checkedFiles, warnings);
  const phase22Dossier = readJson<{ conclusion?: string; noLiveExecution?: boolean; items?: unknown[] }>(join(klinePaths.dossiersDir, "human_review_dossier.json"), checkedFiles, warnings);
  const phase22Lock = readJson<{ maxAllowedConclusion?: string; canApproveLive?: boolean; canConnectApi?: boolean; canSubmitOrder?: boolean; allowedConclusions?: string[] }>(join(klinePaths.indexesDir, "promotion_review_lock.json"), checkedFiles, warnings);
  const phase22DossierMarkdown = join(klinePaths.dossiersDir, "human_review_dossier.md");
  if (!phase22Items) warnings.push("phase22_human_review_items_missing");
  else {
    if (!Array.isArray(phase22Items.items) || phase22Items.items.length < 10) blocked.push("phase22_human_review_items_incomplete");
    if (phase22Items.items?.some((item) => !allowedHumanReviewConclusions.includes(String(item.decision)))) blocked.push("phase22_human_review_invalid_decision");
  }
  if (!phase22Dossier) warnings.push("phase22_human_review_dossier_missing");
  else {
    if (!allowedHumanReviewConclusions.includes(String(phase22Dossier.conclusion))) blocked.push("phase22_human_review_invalid_conclusion");
    if (phase22Dossier.noLiveExecution !== true) blocked.push("phase22_human_review_live_boundary_missing");
    if (phase22Dossier.conclusion === "needs_more_data") warnings.push("phase22_human_review_needs_more_data");
    if (phase22Dossier.conclusion === "rejected") warnings.push("phase22_human_review_rejected");
  }
  if (existsSync(phase22DossierMarkdown)) {
    checkedFiles.push(phase22DossierMarkdown);
    const phase22Text = readFileSync(phase22DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase22Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase22Text)) blocked.push(`phase22_human_review_dossier_forbidden_words:${phase22DossierMarkdown}`);
  } else if (phase22Dossier) {
    blocked.push("phase22_human_review_markdown_missing");
  }
  if (!phase22Lock) warnings.push("phase22_promotion_review_lock_missing");
  else {
    if (phase22Lock.canApproveLive || phase22Lock.canConnectApi || phase22Lock.canSubmitOrder) blocked.push("phase22_promotion_lock_allows_dangerous_action");
    if (!allowedHumanReviewConclusions.includes(String(phase22Lock.maxAllowedConclusion))) blocked.push("phase22_promotion_lock_invalid_conclusion");
    if (phase22Lock.allowedConclusions?.some((conclusion) => !allowedHumanReviewConclusions.includes(conclusion))) blocked.push("phase22_promotion_lock_allows_forbidden_conclusion");
  }

  const testnetPlan = readJson<{ architecture?: { noApiConnection?: boolean; noCredentialStorage?: boolean; noOrderSubmission?: boolean }; credentialIsolation?: { storageAllowed?: boolean; readFromEnvAllowed?: boolean; writeToDiskAllowed?: boolean }; riskControls?: { killSwitch?: { required?: boolean }; emergencyStop?: { required?: boolean }; symbolWhitelist?: { symbols?: string[] }; notionalCap?: { maxVirtualNotionalUsd?: number }; dailyTurnoverCap?: { maxVirtualTurnoverUsd?: number } }; auditLogSchema?: { appendOnly?: boolean; fields?: string[] }; manualReviewGate?: { required?: boolean; currentHumanReviewConclusion?: string }; paperToTestnetPromotionGate?: { currentVerdict?: string; allowedCurrentStage?: string }; noMainnetEnforcement?: { mainnetAllowed?: boolean; liveAllowed?: boolean; orderPlacementAllowed?: boolean }; validation?: { verdict?: string } }>(join(klinePaths.indexesDir, "testnet_only_plan.json"), checkedFiles, warnings);
  const testnetDossierJson = readJson<{ plan?: unknown; validation?: { verdict?: string } }>(join(klinePaths.dossiersDir, "testnet_readiness_dossier.json"), checkedFiles, warnings);
  const testnetDossierMarkdown = join(klinePaths.dossiersDir, "testnet_readiness_dossier.md");
  if (!testnetPlan) warnings.push("testnet_only_plan_missing");
  else {
    if (testnetPlan.architecture?.noApiConnection !== true) blocked.push("testnet_plan_api_connection_enabled");
    if (testnetPlan.architecture?.noCredentialStorage !== true) blocked.push("testnet_plan_credential_storage_not_forbidden");
    if (testnetPlan.architecture?.noOrderSubmission !== true) blocked.push("testnet_plan_order_submission_enabled");
    if (testnetPlan.credentialIsolation?.storageAllowed !== false || testnetPlan.credentialIsolation?.readFromEnvAllowed !== false || testnetPlan.credentialIsolation?.writeToDiskAllowed !== false) blocked.push("testnet_plan_key_isolation_invalid");
    if (testnetPlan.riskControls?.killSwitch?.required !== true) blocked.push("testnet_plan_kill_switch_missing");
    if (testnetPlan.riskControls?.emergencyStop?.required !== true) blocked.push("testnet_plan_emergency_stop_missing");
    if (!Array.isArray(testnetPlan.riskControls?.symbolWhitelist?.symbols) || testnetPlan.riskControls?.symbolWhitelist?.symbols.length === 0) blocked.push("testnet_plan_symbol_whitelist_missing");
    if (!testnetPlan.riskControls?.notionalCap?.maxVirtualNotionalUsd) blocked.push("testnet_plan_notional_cap_missing");
    if (!testnetPlan.riskControls?.dailyTurnoverCap?.maxVirtualTurnoverUsd) blocked.push("testnet_plan_turnover_cap_missing");
    if (testnetPlan.auditLogSchema?.appendOnly !== true || !Array.isArray(testnetPlan.auditLogSchema?.fields)) blocked.push("testnet_plan_audit_log_invalid");
    if (testnetPlan.manualReviewGate?.required !== true) blocked.push("testnet_plan_manual_review_gate_missing");
    if (testnetPlan.paperToTestnetPromotionGate?.currentVerdict !== "not_ready") warnings.push("testnet_plan_not_ready_verdict_changed");
    if (testnetPlan.noMainnetEnforcement?.mainnetAllowed || testnetPlan.noMainnetEnforcement?.liveAllowed || testnetPlan.noMainnetEnforcement?.orderPlacementAllowed) blocked.push("testnet_plan_mainnet_or_live_allowed");
    if (testnetPlan.validation?.verdict === "blocked") blocked.push("testnet_plan_validation_blocked");
  }
  if (!testnetDossierJson) warnings.push("testnet_readiness_dossier_missing");
  if (existsSync(testnetDossierMarkdown)) {
    checkedFiles.push(testnetDossierMarkdown);
    const testnetText = readFileSync(testnetDossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(testnetText) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(testnetText)) blocked.push(`testnet_readiness_dossier_forbidden_words:${testnetDossierMarkdown}`);
  } else if (testnetDossierJson) {
    blocked.push("testnet_readiness_markdown_missing");
  }

  const liveReadinessDesign = readJson<{ boundary?: { mode?: string; currentVerdict?: string; noLiveExecution?: boolean; noApiConnection?: boolean; noCredentialStorage?: boolean; noOrderSubmission?: boolean; noAutoExecution?: boolean }; vaultPolicy?: { storageAllowedNow?: boolean; repoStorageAllowed?: boolean; logStorageAllowed?: boolean; promptStorageAllowed?: boolean }; credentialIsolation?: { plaintextCredentialAllowed?: boolean; environmentReadAllowedNow?: boolean; diskWriteAllowedNow?: boolean }; permissionSeparation?: { readOnlyKeyRequiredFirst?: boolean; tradeKeyMustBeSeparate?: boolean; tradeKeyDisabledByDefault?: boolean; assetOutPermissionForbidden?: boolean }; assetOutDisabledVerification?: { required?: boolean }; riskCaps?: { accountWhitelist?: { required?: boolean; defaultDeny?: boolean; actualExchangeAccountIdsAllowedNow?: boolean }; symbolWhitelist?: { symbols?: string[]; defaultDeny?: boolean }; notionalHardCap?: { maxPilotNotionalUsd?: number }; dailyLossHardCap?: { maxDailyLossPct?: number }; minimumCapitalPilot?: { currentCapitalAuthorizedUsd?: number } }; killSwitch?: { required?: boolean; defaultState?: string; independentFromStrategyCode?: boolean }; manualConfirmation?: { required?: boolean; allowedCurrentDecision?: string; approvalCannotBeGeneratedByCodeScore?: boolean }; orderAuditTrail?: { appendOnly?: boolean; hashChained?: boolean; fields?: string[] }; liveShadowMode?: { requiredBeforeAnyLivePilot?: boolean; noOrderSubmissionInShadowMode?: boolean }; rollbackPlan?: { required?: boolean }; readinessGates?: { liveReadinessCurrentConclusion?: string }; conclusion?: string; validation?: { verdict?: string } }>(join(klinePaths.indexesDir, "live_readiness_audit_design.json"), checkedFiles, warnings);
  const liveReadinessDossierJson = readJson<{ design?: unknown; validation?: { verdict?: string } }>(join(klinePaths.dossiersDir, "live_readiness_dossier.json"), checkedFiles, warnings);
  const liveReadinessDossierMarkdown = join(klinePaths.dossiersDir, "live_readiness_dossier.md");
  if (!liveReadinessDesign) warnings.push("live_readiness_audit_design_missing");
  else {
    if (liveReadinessDesign.boundary?.mode !== "design_only") blocked.push("live_readiness_not_design_only");
    if (liveReadinessDesign.boundary?.currentVerdict !== "live_forbidden") blocked.push("live_readiness_verdict_not_forbidden");
    if (liveReadinessDesign.boundary?.noLiveExecution !== true) blocked.push("live_readiness_live_execution_enabled");
    if (liveReadinessDesign.boundary?.noApiConnection !== true) blocked.push("live_readiness_api_connection_enabled");
    if (liveReadinessDesign.boundary?.noCredentialStorage !== true) blocked.push("live_readiness_credential_storage_enabled");
    if (liveReadinessDesign.boundary?.noOrderSubmission !== true) blocked.push("live_readiness_order_submission_enabled");
    if (liveReadinessDesign.boundary?.noAutoExecution !== true) blocked.push("live_readiness_auto_execution_enabled");
    if (liveReadinessDesign.vaultPolicy?.storageAllowedNow || liveReadinessDesign.vaultPolicy?.repoStorageAllowed || liveReadinessDesign.vaultPolicy?.logStorageAllowed || liveReadinessDesign.vaultPolicy?.promptStorageAllowed) blocked.push("live_readiness_vault_policy_allows_storage");
    if (liveReadinessDesign.credentialIsolation?.plaintextCredentialAllowed || liveReadinessDesign.credentialIsolation?.environmentReadAllowedNow || liveReadinessDesign.credentialIsolation?.diskWriteAllowedNow) blocked.push("live_readiness_credential_isolation_invalid");
    if (liveReadinessDesign.permissionSeparation?.readOnlyKeyRequiredFirst !== true || liveReadinessDesign.permissionSeparation?.tradeKeyMustBeSeparate !== true || liveReadinessDesign.permissionSeparation?.tradeKeyDisabledByDefault !== true) blocked.push("live_readiness_permission_separation_invalid");
    if (liveReadinessDesign.permissionSeparation?.assetOutPermissionForbidden !== true || liveReadinessDesign.assetOutDisabledVerification?.required !== true) blocked.push("live_readiness_asset_out_control_invalid");
    if (liveReadinessDesign.riskCaps?.accountWhitelist?.required !== true || liveReadinessDesign.riskCaps?.accountWhitelist?.defaultDeny !== true || liveReadinessDesign.riskCaps?.accountWhitelist?.actualExchangeAccountIdsAllowedNow !== false) blocked.push("live_readiness_account_whitelist_invalid");
    if (!Array.isArray(liveReadinessDesign.riskCaps?.symbolWhitelist?.symbols) || liveReadinessDesign.riskCaps?.symbolWhitelist?.symbols.length === 0 || liveReadinessDesign.riskCaps?.symbolWhitelist?.defaultDeny !== true) blocked.push("live_readiness_symbol_whitelist_invalid");
    if (!liveReadinessDesign.riskCaps?.notionalHardCap?.maxPilotNotionalUsd) blocked.push("live_readiness_notional_hard_cap_missing");
    if (!liveReadinessDesign.riskCaps?.dailyLossHardCap?.maxDailyLossPct) blocked.push("live_readiness_daily_loss_hard_cap_missing");
    if (liveReadinessDesign.riskCaps?.minimumCapitalPilot?.currentCapitalAuthorizedUsd !== 0) blocked.push("live_readiness_current_capital_authorized");
    if (liveReadinessDesign.killSwitch?.required !== true || liveReadinessDesign.killSwitch?.defaultState !== "engaged" || liveReadinessDesign.killSwitch?.independentFromStrategyCode !== true) blocked.push("live_readiness_kill_switch_invalid");
    if (liveReadinessDesign.manualConfirmation?.required !== true || liveReadinessDesign.manualConfirmation?.allowedCurrentDecision !== "do_not_enable_live" || liveReadinessDesign.manualConfirmation?.approvalCannotBeGeneratedByCodeScore !== true) blocked.push("live_readiness_manual_confirmation_invalid");
    if (liveReadinessDesign.orderAuditTrail?.appendOnly !== true || liveReadinessDesign.orderAuditTrail?.hashChained !== true || !Array.isArray(liveReadinessDesign.orderAuditTrail?.fields)) blocked.push("live_readiness_order_audit_trail_invalid");
    if (liveReadinessDesign.liveShadowMode?.requiredBeforeAnyLivePilot !== true || liveReadinessDesign.liveShadowMode?.noOrderSubmissionInShadowMode !== true) blocked.push("live_readiness_shadow_mode_invalid");
    if (liveReadinessDesign.rollbackPlan?.required !== true) blocked.push("live_readiness_rollback_plan_missing");
    if (liveReadinessDesign.readinessGates?.liveReadinessCurrentConclusion !== "not_ready") blocked.push("live_readiness_gate_not_locked");
    if (liveReadinessDesign.conclusion !== "design_only_live_forbidden") blocked.push("live_readiness_conclusion_not_forbidden");
    if (liveReadinessDesign.validation?.verdict === "blocked") blocked.push("live_readiness_validation_blocked");
  }
  if (!liveReadinessDossierJson) warnings.push("live_readiness_dossier_missing");
  if (existsSync(liveReadinessDossierMarkdown)) {
    checkedFiles.push(liveReadinessDossierMarkdown);
    const liveReadinessText = readFileSync(liveReadinessDossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(liveReadinessText) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(liveReadinessText)) blocked.push(`live_readiness_dossier_forbidden_words:${liveReadinessDossierMarkdown}`);
  } else if (liveReadinessDossierJson) {
    blocked.push("live_readiness_markdown_missing");
  }

  const phase25Report = readJson<{ noLiveExecution?: boolean; verdict?: string; primarySummary?: { cycleCount?: number; rebateDependency?: string; churnRisk?: string; failedBreakoutCycleCount?: number }; researchPassThresholds?: { expectancyNetPositive?: boolean; profitFactorNetAboveOne?: boolean; rebateDependencyNotHigh?: boolean; churnNotExtreme?: boolean } }>(join(klinePaths.indexesDir, "phase25_relative_value_hedge_v4_report.json"), checkedFiles, warnings);
  const phase25DossierMarkdown = join(klinePaths.dossiersDir, "phase25_relative_value_hedge_v4_dossier.md");
  if (!phase25Report) warnings.push("phase25_relative_value_v4_report_missing");
  else {
    if (phase25Report.noLiveExecution !== true) blocked.push("phase25_relative_value_v4_live_boundary_missing");
    if ((phase25Report.primarySummary?.failedBreakoutCycleCount ?? 0) > 0) blocked.push("phase25_failed_breakout_entered_primary_cycles");
    if (phase25Report.verdict === "research_only") warnings.push("phase25_relative_value_v4_research_only");
    if ((phase25Report.primarySummary?.cycleCount ?? 0) < 4) warnings.push("phase25_primary_cycle_count_low");
    if (["high", "extreme"].includes(String(phase25Report.primarySummary?.rebateDependency))) warnings.push("phase25_rebate_dependency_not_cleared");
    if (String(phase25Report.primarySummary?.churnRisk) === "extreme") warnings.push("phase25_churn_risk_extreme");
    if (phase25Report.researchPassThresholds?.expectancyNetPositive !== true) warnings.push("phase25_expectancy_not_positive");
    if (phase25Report.researchPassThresholds?.profitFactorNetAboveOne !== true) warnings.push("phase25_profit_factor_not_above_one");
  }
  if (existsSync(phase25DossierMarkdown)) {
    checkedFiles.push(phase25DossierMarkdown);
    const phase25Text = readFileSync(phase25DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase25Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase25Text)) blocked.push(`phase25_relative_value_v4_dossier_forbidden_words:${phase25DossierMarkdown}`);
  } else if (phase25Report) {
    blocked.push("phase25_relative_value_v4_dossier_missing");
  }

  const phase26V42Report = readJson<{ noLiveExecution?: boolean; verdict?: string; primarySummary?: { cycleCount?: number; profitFactorNet?: number | null; rebateDependency?: string; churnRisk?: string; netWithoutRebate?: number; }; repairChecks?: { failedBreakoutHardBlocked?: boolean; noRebateNetPositive?: boolean; rebateDependencyNotHigh?: boolean; churnNotHigh?: boolean } }>(join(klinePaths.indexesDir, "phase26_relative_value_hedge_v4_2_report.json"), checkedFiles, warnings);
  const phase26V42DossierMarkdown = join(klinePaths.dossiersDir, "phase26_relative_value_hedge_v4_2_dossier.md");
  if (phase26V42Report) {
    if (phase26V42Report.noLiveExecution !== true) blocked.push("phase26_v42_live_boundary_missing");
    if (phase26V42Report.repairChecks?.failedBreakoutHardBlocked !== true) blocked.push("phase26_v42_failed_breakout_not_hard_blocked");
    if (phase26V42Report.repairChecks?.noRebateNetPositive !== true) warnings.push("phase26_v42_no_rebate_net_not_positive");
    if (phase26V42Report.repairChecks?.rebateDependencyNotHigh !== true) warnings.push("phase26_v42_rebate_dependency_not_cleared");
    if (phase26V42Report.repairChecks?.churnNotHigh !== true) warnings.push("phase26_v42_churn_not_cleared");
    if ((phase26V42Report.primarySummary?.cycleCount ?? 0) < 4) warnings.push("phase26_v42_primary_cycle_count_low");
    if (phase26V42Report.primarySummary?.profitFactorNet === null) warnings.push("phase26_v42_profit_factor_loss_denominator_missing");
  }
  if (existsSync(phase26V42DossierMarkdown)) {
    checkedFiles.push(phase26V42DossierMarkdown);
    const phase26V42Text = readFileSync(phase26V42DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase26V42Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase26V42Text)) blocked.push(`phase26_v42_dossier_forbidden_words:${phase26V42DossierMarkdown}`);
  } else if (phase26V42Report) {
    blocked.push("phase26_v42_dossier_missing");
  }

  const phase26DReport = readJson<{ noLiveExecution?: boolean; verdict?: string; oosChecks?: { hasOosCycles?: boolean; profitFactorLossDenominatorObserved?: boolean; noTradeNotOverfiltered?: boolean; walkForwardHasEnoughWindows?: boolean } }>(join(klinePaths.indexesDir, "phase26d_oos_walk_forward_validation.json"), checkedFiles, warnings);
  const phase26DDossierMarkdown = join(klinePaths.dossiersDir, "phase26d_oos_walk_forward_validation.md");
  if (phase26DReport) {
    if (phase26DReport.noLiveExecution !== true) blocked.push("phase26d_live_boundary_missing");
    if (phase26DReport.oosChecks?.hasOosCycles !== true) warnings.push("phase26d_oos_cycles_missing");
    if (phase26DReport.oosChecks?.walkForwardHasEnoughWindows !== true) warnings.push("phase26d_walk_forward_not_sufficient");
    if (phase26DReport.oosChecks?.profitFactorLossDenominatorObserved !== true) warnings.push("phase26d_profit_factor_loss_denominator_missing");
    if (phase26DReport.oosChecks?.noTradeNotOverfiltered !== true) warnings.push("phase26d_no_trade_selection_bias_risk");
    if (phase26DReport.verdict === "pass" && phase26DReport.oosChecks?.hasOosCycles !== true) blocked.push("phase26d_pass_without_oos_cycles");
  }
  if (existsSync(phase26DDossierMarkdown)) {
    checkedFiles.push(phase26DDossierMarkdown);
    const phase26DText = readFileSync(phase26DDossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase26DText) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase26DText)) blocked.push(`phase26d_dossier_forbidden_words:${phase26DDossierMarkdown}`);
  } else if (phase26DReport) {
    blocked.push("phase26d_dossier_missing");
  }

  const phase26V43Report = readJson<{ noLiveExecution?: boolean; allowPhase26F?: boolean; primarySummary?: { cycleCount?: number; oosCycleCount?: number; oosNetWithoutRebate?: number; rebateDependency?: string; churnRisk?: string }; gateChecks?: { hasOosAcceptedCycles?: boolean; noRebateNetPositive?: boolean; oosNetWithoutRebatePositive?: boolean; rebateDependencyNotHigh?: boolean; churnNotHigh?: boolean; failedBreakoutHardBlocked?: boolean; noTradeNotOverfiltered?: boolean }; failureAttribution?: { noRebateGateLowered?: boolean; rebateOrChurnGateRelaxed?: boolean } }>(join(klinePaths.indexesDir, "phase26_relative_value_hedge_v4_3_report.json"), checkedFiles, warnings);
  const phase26V43DossierMarkdown = join(klinePaths.dossiersDir, "phase26_relative_value_hedge_v4_3_dossier.md");
  if (phase26V43Report) {
    if (phase26V43Report.noLiveExecution !== true) blocked.push("phase26_v43_live_boundary_missing");
    if (phase26V43Report.failureAttribution?.noRebateGateLowered === true) blocked.push("phase26_v43_no_rebate_gate_lowered");
    if (phase26V43Report.failureAttribution?.rebateOrChurnGateRelaxed === true) blocked.push("phase26_v43_rebate_or_churn_gate_relaxed");
    if (phase26V43Report.gateChecks?.failedBreakoutHardBlocked !== true) blocked.push("phase26_v43_failed_breakout_not_hard_blocked");
    if (phase26V43Report.gateChecks?.hasOosAcceptedCycles !== true) warnings.push("phase26_v43_oos_cycles_missing");
    if (phase26V43Report.gateChecks?.oosNetWithoutRebatePositive !== true) warnings.push("phase26_v43_oos_no_rebate_net_not_positive");
    if (phase26V43Report.gateChecks?.rebateDependencyNotHigh !== true) warnings.push("phase26_v43_rebate_dependency_not_cleared");
    if (phase26V43Report.gateChecks?.churnNotHigh !== true) warnings.push("phase26_v43_churn_not_cleared");
    if (phase26V43Report.gateChecks?.noTradeNotOverfiltered !== true) warnings.push("phase26_v43_no_trade_selection_bias_risk");
    if (phase26V43Report.allowPhase26F === true && phase26V43Report.gateChecks?.hasOosAcceptedCycles !== true) blocked.push("phase26_v43_allows_phase26f_without_oos_cycles");
    if ((phase26V43Report.primarySummary?.cycleCount ?? 0) < 4) warnings.push("phase26_v43_primary_cycle_count_low");
  }
  if (existsSync(phase26V43DossierMarkdown)) {
    checkedFiles.push(phase26V43DossierMarkdown);
    const phase26V43Text = readFileSync(phase26V43DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase26V43Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase26V43Text)) blocked.push(`phase26_v43_dossier_forbidden_words:${phase26V43DossierMarkdown}`);
  } else if (phase26V43Report) {
    blocked.push("phase26_v43_dossier_missing");
  }

  const phase26FReport = readJson<{ noLiveExecution?: boolean; verdict?: string; allowPhase27?: boolean; audits?: { profitFactorLossDenominatorObserved?: boolean; rebateDependency?: string; churnRisk?: string }; oosChecks?: { hasOosCycles?: boolean; testNetWithoutRebatePositive?: boolean; walkForwardHasEnoughWindows?: boolean; noTradeNotOverfiltered?: boolean; rebateDependencyNotHigh?: boolean; churnNotHigh?: boolean } }>(join(klinePaths.indexesDir, "phase26f_oos_revalidation.json"), checkedFiles, warnings);
  const phase26FDossierMarkdown = join(klinePaths.dossiersDir, "phase26f_oos_revalidation.md");
  if (phase26FReport) {
    if (phase26FReport.noLiveExecution !== true) blocked.push("phase26f_live_boundary_missing");
    if (phase26FReport.oosChecks?.hasOosCycles !== true) warnings.push("phase26f_oos_cycles_missing");
    if (phase26FReport.oosChecks?.testNetWithoutRebatePositive !== true) warnings.push("phase26f_test_no_rebate_net_not_positive");
    if (phase26FReport.oosChecks?.walkForwardHasEnoughWindows !== true) warnings.push("phase26f_walk_forward_not_sufficient");
    if (phase26FReport.oosChecks?.noTradeNotOverfiltered !== true) warnings.push("phase26f_no_trade_selection_bias_risk");
    if (phase26FReport.oosChecks?.rebateDependencyNotHigh !== true) warnings.push("phase26f_rebate_dependency_not_cleared");
    if (phase26FReport.oosChecks?.churnNotHigh !== true) warnings.push("phase26f_churn_not_cleared");
    if (phase26FReport.audits?.profitFactorLossDenominatorObserved !== true) warnings.push("phase26f_profit_factor_loss_denominator_missing");
    if (phase26FReport.allowPhase27 === true && phase26FReport.oosChecks?.hasOosCycles !== true) blocked.push("phase26f_allows_phase27_without_oos_cycles");
    if (phase26FReport.allowPhase27 === true && ["high", "extreme"].includes(String(phase26FReport.audits?.rebateDependency))) blocked.push("phase26f_allows_phase27_with_high_rebate_dependency");
    if (phase26FReport.allowPhase27 === true && ["high", "extreme"].includes(String(phase26FReport.audits?.churnRisk))) blocked.push("phase26f_allows_phase27_with_high_churn");
  }
  if (existsSync(phase26FDossierMarkdown)) {
    checkedFiles.push(phase26FDossierMarkdown);
    const phase26FText = readFileSync(phase26FDossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase26FText) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase26FText)) blocked.push(`phase26f_dossier_forbidden_words:${phase26FDossierMarkdown}`);
  } else if (phase26FReport) {
    blocked.push("phase26f_dossier_missing");
  }

  const phase27Report = readJson<{ noLiveExecution?: boolean; allowPhase28?: boolean; expandedAudits?: { stability?: string; regime?: string; eligibility?: string }; rebateDependencyAudit?: { dependencyLevel?: string }; churnRiskAudit?: { churnRiskLevel?: string }; hedgeCycleJournal?: { cycleCount?: number }; combinedEquity?: { path?: string }; exposureSeries?: { path?: string }; mismatchEvents?: { path?: string } }>(join(klinePaths.indexesDir, "phase27_expanded_paper_replay.json"), checkedFiles, warnings);
  const phase27DossierMarkdown = join(klinePaths.dossiersDir, "phase27_expanded_dual_account_paper_replay.md");
  if (phase27Report) {
    if (phase27Report.noLiveExecution !== true) blocked.push("phase27_live_boundary_missing");
    if ((phase27Report.hedgeCycleJournal?.cycleCount ?? 0) === 0) warnings.push("phase27_hedge_cycle_journal_empty");
    if (!phase27Report.combinedEquity?.path || !existsSync(phase27Report.combinedEquity.path)) blocked.push("phase27_combined_equity_missing");
    if (!phase27Report.exposureSeries?.path || !existsSync(phase27Report.exposureSeries.path)) blocked.push("phase27_exposure_series_missing");
    if (!phase27Report.mismatchEvents?.path || !existsSync(phase27Report.mismatchEvents.path)) blocked.push("phase27_mismatch_events_missing");
    if (phase27Report.expandedAudits?.stability === "reject") warnings.push("phase27_stability_reject");
    if (phase27Report.expandedAudits?.regime === "reject") warnings.push("phase27_regime_reject");
    if (["high", "extreme"].includes(String(phase27Report.rebateDependencyAudit?.dependencyLevel))) warnings.push("phase27_rebate_dependency_high");
    if (["high", "extreme"].includes(String(phase27Report.churnRiskAudit?.churnRiskLevel))) warnings.push("phase27_churn_high");
    if (phase27Report.allowPhase28 === true && phase27Report.expandedAudits?.eligibility !== "observe_only") blocked.push("phase27_allows_phase28_without_observe_only_eligibility");
  }
  if (existsSync(phase27DossierMarkdown)) {
    checkedFiles.push(phase27DossierMarkdown);
    const phase27Text = readFileSync(phase27DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase27Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase27Text)) blocked.push(`phase27_dossier_forbidden_words:${phase27DossierMarkdown}`);
  } else if (phase27Report) {
    blocked.push("phase27_dossier_missing");
  }

  const phase28Report = readJson<{ noLiveExecution?: boolean; decision?: string; allowPhase29And30?: boolean; promotionReviewLock?: { approvedForLive?: boolean; approvedForTestnet?: boolean; maxAllowedStage?: string; codeScoreCannotOverrideHumanReview?: boolean }; reviewItems?: Array<{ status?: string; check?: string }> }>(join(klinePaths.indexesDir, "phase28_human_review_report.json"), checkedFiles, warnings);
  const phase28DossierMarkdown = join(klinePaths.dossiersDir, "human_review_dossier.md");
  if (phase28Report) {
    if (phase28Report.noLiveExecution !== true) blocked.push("phase28_live_boundary_missing");
    if (!["approved_for_more_research", "needs_more_data", "rejected"].includes(String(phase28Report.decision))) blocked.push("phase28_invalid_human_review_decision");
    if (phase28Report.promotionReviewLock?.approvedForLive !== false) blocked.push("phase28_human_review_approved_live");
    if (phase28Report.promotionReviewLock?.approvedForTestnet !== false) blocked.push("phase28_human_review_approved_testnet");
    if (phase28Report.promotionReviewLock?.maxAllowedStage !== "more_research_only") blocked.push("phase28_promotion_lock_not_research_only");
    if (phase28Report.promotionReviewLock?.codeScoreCannotOverrideHumanReview !== true) blocked.push("phase28_code_score_can_override_human_review");
    if ((phase28Report.reviewItems?.length ?? 0) < 10) warnings.push("phase28_human_review_items_incomplete");
    if (phase28Report.allowPhase29And30 === true && phase28Report.decision !== "approved_for_more_research") blocked.push("phase28_allows_next_phase_without_human_approval");
  }
  if (existsSync(phase28DossierMarkdown)) {
    checkedFiles.push(phase28DossierMarkdown);
    const phase28Text = readFileSync(phase28DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase28Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase28Text)) blocked.push(`phase28_dossier_forbidden_words:${phase28DossierMarkdown}`);
  } else if (phase28Report) {
    blocked.push("phase28_dossier_missing");
  }

  const phase29Report = readJson<{ noLiveExecution?: boolean; npmAvailable?: boolean; frontendVerified?: boolean; verdict?: string; blockingReasons?: string[] }>(join(klinePaths.indexesDir, "phase29_local_build_closure.json"), checkedFiles, warnings);
  const localEngineeringClosureForPhase29 = readJson<{ verdict?: string; frontendBuildVerified?: boolean; frontendDevVerified?: boolean }>(join(klinePaths.indexesDir, "local_engineering_closure.json"), checkedFiles, warnings);
  const phase29DossierMarkdown = join(klinePaths.dossiersDir, "phase29_local_build_closure.md");
  if (phase29Report) {
    if (phase29Report.noLiveExecution !== true) blocked.push("phase29_live_boundary_missing");
    if (phase29Report.frontendVerified === true && !(localEngineeringClosureForPhase29?.verdict === "verified" && localEngineeringClosureForPhase29.frontendBuildVerified === true && localEngineeringClosureForPhase29.frontendDevVerified === true)) blocked.push("phase29_frontend_verified_without_build_record");
    if (phase29Report.npmAvailable !== true) warnings.push("phase29_npm_missing");
    if (phase29Report.verdict === "blocked") warnings.push("phase29_local_build_closure_blocked");
  }
  if (existsSync(phase29DossierMarkdown)) {
    checkedFiles.push(phase29DossierMarkdown);
    const phase29Text = readFileSync(phase29DossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase29Text) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase29Text)) blocked.push(`phase29_dossier_forbidden_words:${phase29DossierMarkdown}`);
  } else if (phase29Report) {
    blocked.push("phase29_dossier_missing");
  }

  const phase30AProfitFactor = readJson<Phase30AProfitFactorIntegrityShape>(join(klinePaths.indexesDir, "profit_factor_integrity_audit.json"), checkedFiles, warnings);
  const phase30AAccounting = readJson<Phase30AAccountingIntegrityShape>(join(klinePaths.indexesDir, "hedge_cycle_accounting_integrity_audit.json"), checkedFiles, warnings);
  const phase30AStale = readJson<Phase30AStaleArtifactsShape>(join(klinePaths.indexesDir, "accounting_affected_stale_artifacts.json"), checkedFiles, warnings);
  const phase30AMetrics = readJson<unknown>(join(klinePaths.indexesDir, "corrected_hedge_cycle_metrics.json"), checkedFiles, warnings);
  const phase30ARobustness = readJson<Phase30ACorrectedRobustnessShape>(join(klinePaths.indexesDir, "corrected_dual_account_robustness.json"), checkedFiles, warnings);
  const phase30APromotion = readJson<Phase30ACorrectedPromotionShape>(join(klinePaths.indexesDir, "corrected_dual_account_promotion.json"), checkedFiles, warnings);
  const phase30ALocal = readJson<Phase30ALocalEngineeringClosureShape>(join(klinePaths.indexesDir, "local_engineering_closure.json"), checkedFiles, warnings);
  const phase31LossDenominator = readJson<Phase31LossDenominatorValidationShape>(join(klinePaths.indexesDir, "phase31_loss_denominator_validation.json"), checkedFiles, warnings);
  const phase32ExpandedOos = readJson<Phase32ExpandedOosPrimaryReplayShape>(join(klinePaths.indexesDir, "phase32_expanded_oos_primary_replay.json"), checkedFiles, warnings);
  const phase33CandidateDiagnostic = readJson<Phase33CandidateLossDenominatorDiagnosticShape>(join(klinePaths.indexesDir, "phase33_candidate_loss_denominator_diagnostic.json"), checkedFiles, warnings);
  const phase34BorderlineProbe = readJson<Phase34BorderlineAcceptedCycleProbeShape>(join(klinePaths.indexesDir, "phase34_borderline_accepted_cycle_probe.json"), checkedFiles, warnings);
  const phase35OutcomeLeakage = readJson<Phase35OutcomeLeakageAuditShape>(join(klinePaths.indexesDir, "phase35_outcome_leakage_audit.json"), checkedFiles, warnings);
  const phase36LeakageFreeV44 = readJson<Phase36LeakageFreeRelativeValueShape>(join(klinePaths.indexesDir, "phase36_leakage_free_relative_value_v4_4.json"), checkedFiles, warnings);
  const phase37PolicyGrid = readJson<Phase37LeakageFreePolicyGridShape>(join(klinePaths.indexesDir, "phase37_leakage_free_policy_grid.json"), checkedFiles, warnings);
  const phase38ExpandedLeakageFreeOos = readJson<Phase38ExpandedLeakageFreeOosValidationShape>(join(klinePaths.indexesDir, "phase38_expanded_leakage_free_oos_validation.json"), checkedFiles, warnings);
  const phase30ADossierMarkdown = join(klinePaths.dossiersDir, "phase30a_corrected_accounting_dossier.md");
  const phase30ADossierJson = join(klinePaths.dossiersDir, "phase30a_corrected_accounting_dossier.json");
  if (!phase30AProfitFactor) warnings.push("phase30a_profit_factor_integrity_missing");
  else {
    if (phase30AProfitFactor.scope !== "hedge_cycle_primary") blocked.push("phase30a_profit_factor_scope_not_hedge_cycle_primary");
    if (phase30AProfitFactor.verdict === "blocked") blocked.push("phase30a_profit_factor_integrity_blocked");
    if (phase30AProfitFactor.denominatorObserved !== true) {
      if (phase31LossDenominator?.stressOnly === true && phase31LossDenominator.stressProfitFactorIntegrity?.denominatorObserved === true) {
        warnings.push("phase30a_primary_loss_denominator_missing_stress_validated");
      } else {
        warnings.push("phase30a_profit_factor_loss_denominator_missing");
        warnings.push("phase31_loss_denominator_validation_missing");
      }
    }
  }
  if (!phase30AAccounting) warnings.push("phase30a_hedge_cycle_accounting_integrity_missing");
  else {
    if (phase30AAccounting.verdict === "blocked" || (phase30AAccounting.blockedIssueCount ?? 0) > 0) blocked.push("phase30a_hedge_cycle_accounting_integrity_blocked");
    if ((phase30AAccounting.issueCount ?? 0) > 0) warnings.push("phase30a_hedge_cycle_accounting_integrity_has_issues");
  }
  if (!phase30AStale) warnings.push("phase30a_accounting_stale_marker_missing");
  else {
    if (!Array.isArray(phase30AStale.artifacts)) blocked.push("phase30a_accounting_stale_marker_shape_invalid");
    if ((phase30AStale.staleCount ?? 0) > 0) warnings.push("phase30a_accounting_affected_artifacts_marked_stale");
  }
  if (!phase30AMetrics) warnings.push("phase30a_corrected_metrics_missing");
  if (!phase30ARobustness) warnings.push("phase30a_corrected_robustness_missing");
  else if (phase30ARobustness.verdict === "blocked") blocked.push("phase30a_corrected_robustness_blocked");
  if (!phase30APromotion) warnings.push("phase30a_corrected_promotion_missing");
  else {
    if (phase30APromotion.testnetAllowed || phase30APromotion.liveAllowed || phase30APromotion.apiAllowed) blocked.push("phase30a_corrected_promotion_allows_api_testnet_or_live");
    if (!["research_only", "observe_only"].includes(String(phase30APromotion.maxAllowedStage))) blocked.push("phase30a_corrected_promotion_invalid_stage");
  }
  if (!phase30ALocal) warnings.push("phase30a_local_engineering_closure_missing");
  else {
    if (phase30ALocal.npmAvailable !== true) warnings.push("phase30a_npm_unavailable");
    if (phase30ALocal.frontendBuildVerified !== true) warnings.push("phase30a_frontend_build_unverified");
    if (phase30ALocal.frontendDevVerified !== true) warnings.push("phase30a_frontend_dev_unverified");
  }
  if (existsSync(phase30ADossierMarkdown) && existsSync(phase30ADossierJson)) {
    checkedFiles.push(phase30ADossierMarkdown, phase30ADossierJson);
    const phase30AText = readFileSync(phase30ADossierMarkdown, "utf8");
    if (includesProhibitedRecommendation(phase30AText) || /\b(GUARANTEED PROFIT|REAL EXECUTION READY)\b/i.test(phase30AText)) blocked.push(`phase30a_dossier_forbidden_words:${phase30ADossierMarkdown}`);
  } else if (phase30AProfitFactor || phase30AAccounting || phase30AMetrics || phase30ARobustness || phase30APromotion) {
    blocked.push("phase30a_corrected_accounting_dossier_missing");
  }
  if (phase31LossDenominator) {
    if (phase31LossDenominator.noLiveExecution !== true) blocked.push("phase31_live_boundary_missing");
    if (phase31LossDenominator.verdict === "blocked") blocked.push("phase31_loss_denominator_validation_blocked");
    if (phase31LossDenominator.stressOnly !== true) blocked.push("phase31_denominator_validation_not_marked_stress_only");
    if (phase31LossDenominator.primaryReplayDenominatorObserved !== true) warnings.push("phase31_primary_replay_denominator_still_missing");
  }
  if (phase32ExpandedOos) {
    if (phase32ExpandedOos.noLiveExecution !== true) blocked.push("phase32_live_boundary_missing");
    if ((phase32ExpandedOos.expandedMonths?.length ?? 0) < 12) warnings.push("phase32_expanded_months_below_12");
    if ((phase32ExpandedOos.cycleCount ?? 0) < 30) warnings.push("phase32_primary_cycle_count_below_30");
    if (phase32ExpandedOos.profitFactorIntegrity?.denominatorObserved !== true) warnings.push("phase32_real_profit_factor_denominator_missing");
    if (phase32ExpandedOos.verdict !== "research_only" && phase32ExpandedOos.profitFactorIntegrity?.denominatorObserved !== true) blocked.push("phase32_promoted_without_real_loss_denominator");
  } else if (phase30AProfitFactor?.denominatorObserved !== true) {
    warnings.push("phase32_expanded_oos_primary_replay_missing");
  }
  if (phase33CandidateDiagnostic) {
    if (phase33CandidateDiagnostic.noLiveExecution !== true) blocked.push("phase33_live_boundary_missing");
    if ((phase33CandidateDiagnostic.candidateCount ?? 0) === 0) warnings.push("phase33_candidate_pool_missing");
    if (phase33CandidateDiagnostic.candidateProfitFactorIntegrity?.denominatorObserved !== true) warnings.push("phase33_candidate_loss_denominator_missing");
    if (phase33CandidateDiagnostic.acceptedProfitFactorIntegrity?.denominatorObserved !== true) warnings.push("phase33_accepted_primary_loss_denominator_still_missing");
    if (phase33CandidateDiagnostic.gateInterpretation === "gate_blocks_unprofitable_candidate_pool") warnings.push("phase33_gate_blocks_unprofitable_candidate_pool");
  } else if (phase32ExpandedOos?.profitFactorIntegrity?.denominatorObserved !== true) {
    warnings.push("phase33_candidate_loss_denominator_diagnostic_missing");
  }
  if (phase34BorderlineProbe) {
    if (phase34BorderlineProbe.noLiveExecution !== true) blocked.push("phase34_live_boundary_missing");
    if (phase34BorderlineProbe.verdict !== "research_only") blocked.push("phase34_promoted_above_research_only");
    if ((phase34BorderlineProbe.candidateCount ?? 0) === 0) warnings.push("phase34_candidate_pool_missing");
    const diagnosticLossProbe = phase34BorderlineProbe.probeResults?.find((result) => result.profitFactorIntegrity?.denominatorObserved === true);
    if (!diagnosticLossProbe) warnings.push("phase34_no_borderline_loss_denominator_found");
    if (diagnosticLossProbe && (diagnosticLossProbe.noRebateSurvivalViolationCount ?? 0) > 0) warnings.push("phase34_loss_denominator_requires_no_rebate_gate_violation");
    if (phase34BorderlineProbe.structuralFinding === "per_cycle_no_rebate_survival_blocks_loss_denominator") warnings.push("phase34_structural_no_rebate_gate_blocks_primary_loss_denominator");
  } else if (phase33CandidateDiagnostic?.acceptedProfitFactorIntegrity?.denominatorObserved !== true) {
    warnings.push("phase34_borderline_accepted_cycle_probe_missing");
  }
  if (phase35OutcomeLeakage) {
    if (phase35OutcomeLeakage.noLiveExecution !== true) blocked.push("phase35_live_boundary_missing");
    if (phase35OutcomeLeakage.correctedPromotion?.apiAllowed || phase35OutcomeLeakage.correctedPromotion?.testnetAllowed || phase35OutcomeLeakage.correctedPromotion?.liveAllowed) blocked.push("phase35_corrected_promotion_allows_api_testnet_or_live");
    if (phase35OutcomeLeakage.correctedPromotion?.maxAllowedStage !== "research_only") blocked.push("phase35_corrected_promotion_not_research_only");
    if (phase35OutcomeLeakage.outcomeLeakageDetected === true) warnings.push("phase35_outcome_leakage_detected_v43_diagnostic_only");
    if (phase35OutcomeLeakage.correctedInterpretation === "strategy_fails_without_outcome_filter") warnings.push("phase35_leakage_free_pool_fails");
    if ((phase35OutcomeLeakage.leakageFreePreTrade?.losingCycleCount ?? 0) === 0) warnings.push("phase35_leakage_free_loss_denominator_missing");
  } else if (phase34BorderlineProbe?.structuralFinding === "per_cycle_no_rebate_survival_blocks_loss_denominator") {
    warnings.push("phase35_outcome_leakage_audit_missing");
  }
  if (phase36LeakageFreeV44) {
    if (phase36LeakageFreeV44.noLiveExecution !== true) blocked.push("phase36_live_boundary_missing");
    if (phase36LeakageFreeV44.preTradeOnlyChecks?.usesRealizedPnlForSelection || phase36LeakageFreeV44.preTradeOnlyChecks?.usesOutcomeFieldsForSelection) blocked.push("phase36_uses_outcome_fields_for_selection");
    if (phase36LeakageFreeV44.promotion?.apiAllowed || phase36LeakageFreeV44.promotion?.testnetAllowed || phase36LeakageFreeV44.promotion?.liveAllowed) blocked.push("phase36_promotion_allows_api_testnet_or_live");
    if (phase36LeakageFreeV44.promotion?.maxAllowedStage !== "research_only") blocked.push("phase36_promotion_not_research_only");
    if (phase36LeakageFreeV44.researchChecks?.hasLossDenominator !== true) warnings.push("phase36_loss_denominator_missing");
    if (phase36LeakageFreeV44.researchChecks?.sampleLargeEnough !== true) warnings.push("phase36_sample_below_research_pass_threshold");
    if (phase36LeakageFreeV44.researchChecks?.rebateDependencyAcceptable !== true) warnings.push("phase36_rebate_dependency_not_acceptable");
    if (phase36LeakageFreeV44.verdict !== "research_pass_candidate") warnings.push("phase36_not_research_pass_candidate");
  } else if (phase35OutcomeLeakage?.outcomeLeakageDetected === true) {
    warnings.push("phase36_leakage_free_v4_4_missing");
  }
  if (phase37PolicyGrid) {
    if (phase37PolicyGrid.noLiveExecution !== true) blocked.push("phase37_live_boundary_missing");
    if (phase37PolicyGrid.verdict !== "research_only") blocked.push("phase37_promoted_above_research_only");
    if (!phase37PolicyGrid.bestNonRebateDependentPolicy) warnings.push("phase37_no_non_rebate_dependent_policy_found");
    if (phase37PolicyGrid.bestNonRebateDependentPolicy?.passesMinimumSample !== true) warnings.push("phase37_best_policy_sample_below_threshold");
    if (phase37PolicyGrid.conclusion === "promising_but_sample_too_small") warnings.push("phase37_promising_but_needs_expanded_oos");
  } else if (phase36LeakageFreeV44) {
    warnings.push("phase37_policy_grid_missing");
  }
  if (phase38ExpandedLeakageFreeOos) {
    if (phase38ExpandedLeakageFreeOos.noLiveExecution !== true) blocked.push("phase38_live_boundary_missing");
    if (phase38ExpandedLeakageFreeOos.verdict !== "research_only") blocked.push("phase38_promoted_above_research_only");
    if (phase38ExpandedLeakageFreeOos.promotion?.apiAllowed || phase38ExpandedLeakageFreeOos.promotion?.testnetAllowed || phase38ExpandedLeakageFreeOos.promotion?.liveAllowed) blocked.push("phase38_promotion_allows_api_testnet_or_live");
    if (phase38ExpandedLeakageFreeOos.promotion?.maxAllowedStage !== "research_only") blocked.push("phase38_promotion_not_research_only");
    if (phase38ExpandedLeakageFreeOos.validationChecks?.preTradeOnlySelection !== true) blocked.push("phase38_not_pretrade_only");
    if (phase38ExpandedLeakageFreeOos.validationChecks?.hasLossDenominator !== true) warnings.push("phase38_loss_denominator_missing");
    if (phase38ExpandedLeakageFreeOos.validationChecks?.sampleLargeEnough !== true) warnings.push("phase38_sample_below_threshold");
    if (phase38ExpandedLeakageFreeOos.validationChecks?.monthCoverageEnough !== true) warnings.push("phase38_selected_month_coverage_too_sparse");
    if (phase38ExpandedLeakageFreeOos.validationChecks?.rebateContributionAcceptable !== true) warnings.push("phase38_rebate_contribution_not_acceptable");
    if (phase38ExpandedLeakageFreeOos.conclusion !== "oos_research_pass_candidate") warnings.push(`phase38_${phase38ExpandedLeakageFreeOos.conclusion ?? "not_research_pass"}`);
  } else if (phase37PolicyGrid?.conclusion === "promising_but_sample_too_small") {
    warnings.push("phase38_expanded_oos_validation_missing");
  }

  for (const reportPath of collectReportFiles(root)) {
    checkedFiles.push(reportPath);
    const text = readFileSync(reportPath, "utf8");
    if (includesProhibitedRecommendation(text)) blocked.push(`prohibited_recommendation_term:${reportPath}`);
    if (reportPath.endsWith(".md") && reportPath.includes("institutional_dossier")) {
      const jsonPath = reportPath.replace(/\.md$/, ".json");
      if (!existsSync(jsonPath)) warnings.push(`dossier_json_pair_missing:${jsonPath}`);
    }
    if ((reportPath.endsWith(".md") && reportPath.includes("portfolio_dossier")) || (reportPath.endsWith(".md") && reportPath.includes("institutional_dossier"))) {
      for (const requiredSection of [
        "Feature Store Coverage",
        "Signal Registry Summary",
        "Execution Quality Simulation",
        "Strategy Decay Monitor",
        "Failure Memory",
        "Human Review",
        "Risk Budget",
        "Model Governance Summary",
        "Strategy Entry Lab",
        "Exit Strategy Lab",
        "Stoploss Matrix",
        "Takeprofit Matrix",
        "Trailing Stop Matrix",
        "Time Stop Matrix",
        "Position Sizing Lab",
        "Fee/Rebate Scenario Matrix",
        "Fake Breakout Filter Lab",
        "Strategy Candidate Ranking",
        "Paper Replay Clock",
        "Signal Registry Outcomes",
        "Failure Memory Updates",
        "Required Next Experiments"
      ]) {
        if (!text.includes(requiredSection)) warnings.push(`governance_section_missing:${requiredSection}:${reportPath}`);
      }
    }
    if (reportPath.endsWith(".json") && reportPath.includes("institutional_dossier")) {
      const markdownPath = reportPath.replace(/\.json$/, ".md");
      if (!existsSync(markdownPath)) warnings.push(`dossier_markdown_pair_missing:${markdownPath}`);
      auditDossierPromotion(reportPath, blocked);
    }
    if (reportPath.endsWith(".json") && reportPath.includes("portfolio_dossier")) {
      const parsed = JSON.parse(text) as { datasetCount?: number; robustnessScore?: { verdict?: string; totalScore?: number }; failures?: Array<{ category?: string }> };
      if ((parsed.robustnessScore?.verdict === "paper_candidate" || parsed.robustnessScore?.verdict === "manual_review_candidate") && (parsed.datasetCount ?? 0) === 0) {
        blocked.push(`robustness_score_exceeds_data_cap:${reportPath}`);
      }
      if (Array.isArray(parsed.failures) && parsed.failures.some((failure) => !failure.category)) warnings.push(`failed_trial_without_failure_category:${reportPath}`);
    }
    if (reportPath.endsWith(".json") && reportPath.includes("strategy_lab_dossier")) {
      const parsed = JSON.parse(text) as { candidatePromotionAudit?: { verdict?: string }; paperReplayArtifact?: { verdict?: string } };
      if (parsed.candidatePromotionAudit?.verdict === "blocked") blocked.push(`candidate_promotion_audit_blocked:${reportPath}`);
      if (parsed.paperReplayArtifact?.verdict && /live/i.test(parsed.paperReplayArtifact.verdict)) blocked.push(`paper_replay_marked_live:${reportPath}`);
    }
  }

  if (existsSync(root)) {
    const dataDirectoryReport = validateDataDirectories(".");
    checkedFiles.push("data_directory_structure");
    if (dataDirectoryReport.missingDirectories.length > 0) warnings.push(`data_directories_missing:${dataDirectoryReport.missingDirectories.length}`);

    const strategyLabIndex = readJson<StrategyLabResultIndex>(join(root, "strategy_lab_result_index.json"), checkedFiles, warnings);
    if (!strategyLabIndex) warnings.push("strategy_lab_result_index_missing");
    else {
      if (!Array.isArray(strategyLabIndex.runs)) {
        blocked.push("strategy_lab_result_index_shape_invalid");
      } else for (const run of strategyLabIndex.runs ?? []) {
        const artifactAudit = auditStrategyLabArtifacts(run);
        if (artifactAudit.verdict === "blocked") blocked.push(`strategy_lab_artifact_audit_blocked:${run.runId}`);
        if (artifactAudit.verdict === "warning") warnings.push(`strategy_lab_artifact_audit_warning:${run.runId}`);
        for (let index = 0; index < Math.min(run.dossierMarkdownPaths.length, run.dossierJsonPaths.length); index += 1) {
          const review = reviewStrategyLabDossier({ dossierPath: run.dossierMarkdownPaths[index]!, jsonPath: run.dossierJsonPaths[index]! });
          if (review.verdict === "blocked") blocked.push(`strategy_lab_dossier_review_blocked:${run.dossierMarkdownPaths[index]}`);
          if (review.verdict === "warning") warnings.push(`strategy_lab_dossier_review_warning:${run.dossierMarkdownPaths[index]}`);
        }
      }
    }

    const waitingReport = readJson<{ candidateCount?: number }>(join(root, "waiting_for_first_real_data.json"), checkedFiles, warnings);
    if (!waitingReport) warnings.push("first_real_data_waiting_report_missing");
    const commandSummary = readJson<UserCommandSummaryShape>(join(root, "user_command_summary.json"), checkedFiles, warnings);
    if (!commandSummary) warnings.push("user_command_summary_missing");
    else if (!Array.isArray(commandSummary.commands)) blocked.push("user_command_summary_shape_invalid");
    const triage = readJson<CandidateTriageReport>(join(root, "candidate_result_triage.json"), checkedFiles, warnings);
    const rankingArtifactsDirExists = existsSync(join(root, "candidate_rankings"));
    if (rankingArtifactsDirExists && !triage) warnings.push("candidate_result_triage_missing");

    const catalog = readJson<UserOfflineDatasetCatalog>(join(root, "user_offline_catalog.json"), checkedFiles, warnings);
    if (!catalog) warnings.push("user_offline_catalog_missing");
    else {
      if (!Array.isArray(catalog.datasets)) blocked.push("user_offline_catalog_shape_invalid");
      if (catalog.readyCount > 0 && !existsSync(join(root, "real_offline_trials")) && !existsSync(join(root, "portfolio_dossiers"))) {
        warnings.push("ready_dataset_without_batch_trial");
      }
    }

    const featureStore = readJson<FeatureStoreShape>(join(root, "feature_store.json"), checkedFiles, warnings);
    if (featureStore) {
      for (const feature of featureStore.features ?? []) {
        if (feature.status === "active" && feature.usesFutureData) blocked.push(`active_feature_future_leakage:${feature.featureId ?? "unknown"}`);
        if (feature.status === "active" && (!Array.isArray(feature.inputFields) || feature.inputFields.length === 0)) blocked.push(`active_feature_missing_inputs:${feature.featureId ?? "unknown"}`);
      }
    }

    const signalStore = readJson<SignalStoreShape>(join(root, "signals.json"), checkedFiles, warnings);
    if (signalStore && signalStore.signals?.some((signal) => !["reject", "observe_only", "paper_simulation", "blocked"].includes(String(signal.finalAction)))) {
      blocked.push("signal_registry_forbidden_action");
    }

    const notes = readJson<NoteStoreShape>(join(root, "research_notes.json"), checkedFiles, warnings);
    if (notes && notes.notes?.some((note) => note.forbiddenExecutionInstructionPresent)) blocked.push("research_note_contains_execution_instruction");

    const reviews = readJson<HumanReviewStoreShape>(join(root, "human_reviews.json"), checkedFiles, warnings);
    if (reviews && reviews.reviews.filter((review) => review.status === "pending").length > 20) warnings.push("human_review_queue_large");

    const failures = readJson<FailureMemoryStoreShape>(join(root, "failure_memory.json"), checkedFiles, warnings);
    if (failures && failures.failures.filter((failure) => failure.status === "open").length > 10) warnings.push("failure_memory_unreviewed_large");

    const portfolios = readJson<StrategyPortfolioStoreShape>(join(root, "strategy_portfolios.json"), checkedFiles, warnings);
    if (portfolios && portfolios.reports?.some((report) => report.concentrationRisk === "high")) warnings.push("strategy_portfolio_concentration_risk_high");

    const budgets = readJson<RiskBudgetStoreShape>(join(root, "risk_budgets.json"), checkedFiles, warnings);
    if (budgets && budgets.checks?.some((check) => check.verdict === "blocked")) warnings.push("risk_budget_breach_reported");

    const shouldExpectStrategyLabArtifacts = !strategyLabIndex || (Array.isArray(strategyLabIndex.runs) && strategyLabIndex.runs.length > 0);
    const matricesDir = join(root, "matrices");
    if (existsSync(matricesDir)) {
      const matrixFiles = readdirSync(matricesDir).filter((file) => file.endsWith(".json"));
      if (shouldExpectStrategyLabArtifacts && matrixFiles.length === 0) warnings.push("strategy_lab_matrix_artifacts_missing");
      for (const file of matrixFiles) checkedFiles.push(join(matricesDir, file));
    }

    const ranking = readJson<StrategyCandidateRankingStoreShape>(join(root, "strategy_candidate_ranking.json"), checkedFiles, warnings);
    if (ranking) {
      for (const candidate of ranking.candidates ?? []) {
        const reasons = candidate.downgradeReasons ?? [];
        const highVerdict = candidate.verdict === "paper_replay_candidate" || candidate.verdict === "human_review_required";
        if (reasons.includes("rebate_dependency_high") && highVerdict) blocked.push("rebate_dependent_candidate_not_downgraded");
        if (reasons.includes("execution_fragile") && highVerdict) blocked.push("execution_fragile_candidate_not_downgraded");
        if (reasons.includes("risk_budget_breach") && candidate.verdict !== "reject") blocked.push("risk_budget_breach_candidate_not_rejected");
        if ((candidate.datasets?.length ?? 0) < 2 && highVerdict) blocked.push("single_dataset_candidate_promoted_too_high");
      }
    }

    const rankingDir = join(root, "candidate_rankings");
    if (existsSync(rankingDir)) {
      const files = readdirSync(rankingDir).filter((file) => file.endsWith(".json"));
      if (shouldExpectStrategyLabArtifacts && files.length === 0) warnings.push("candidate_ranking_artifacts_missing");
      for (const file of files) {
        const path = join(rankingDir, file);
        checkedFiles.push(path);
        const parsed = JSON.parse(readFileSync(path, "utf8")) as CandidateRankingArtifactShape;
        if (!staleLegacy && (parsed.candidates?.length ?? parsed.candidateCount ?? 0) > 0) warnings.push(`legacy_candidate_ranking_without_stale_marker:${path}`);
        if ((parsed.candidateCount ?? 0) > 0 && !Array.isArray(parsed.topCandidates)) blocked.push(`candidate_ranking_top_candidates_missing:${path}`);
        for (const candidate of parsed.candidates ?? []) {
          const reasons = candidate.downgradeReasons ?? [];
          const highVerdict = candidate.verdict === "paper_replay_candidate" || candidate.verdict === "human_review_required";
          if (reasons.includes("rebate_dependency_high") && highVerdict) blocked.push(`candidate_ranking_rebate_dependency_not_downgraded:${path}`);
          if (reasons.includes("execution_fragile") && highVerdict) blocked.push(`candidate_ranking_execution_fragile_not_downgraded:${path}`);
        }
      }
    }

    const paperReplays = readJson<PaperReplayStoreShape>(join(root, "paper_replay_runs.json"), checkedFiles, warnings);
    if (paperReplays) {
      if (paperReplays.replays?.some((replay) => replay.forbiddenExecutionActionPresent)) blocked.push("paper_replay_forbidden_execution_action");
      if (paperReplays.replays?.some((replay) => replay.signals?.some((signal) => !["reject", "observe_only", "paper_simulation", "blocked"].includes(String(signal.finalAction))))) {
        blocked.push("paper_replay_signal_forbidden_action");
      }
      if (paperReplays.replays?.some((replay) => (replay.signals?.length ?? 0) > 0 && (replay.failureMemories?.length ?? 0) === 0)) warnings.push("paper_replay_without_failure_memory_updates");
    }

    const paperReplayDir = join(root, "paper_replays");
    if (existsSync(paperReplayDir)) {
      for (const replayFolder of readdirSync(paperReplayDir)) {
        const summaryPath = join(paperReplayDir, replayFolder, "summary.json");
        if (!existsSync(summaryPath)) {
          warnings.push(`paper_replay_summary_missing:${replayFolder}`);
          continue;
        }
        checkedFiles.push(summaryPath);
        const parsed = JSON.parse(readFileSync(summaryPath, "utf8")) as PaperReplayArtifactShape;
        for (const linked of [parsed.replaySeriesPath, parsed.signalsPath, parsed.failuresPath, parsed.tradeJournalPath]) {
          if (linked && !existsSync(linked)) blocked.push(`paper_replay_linked_artifact_missing:${linked}`);
        }
        if ((parsed.signalCount ?? 0) === 0) warnings.push(`paper_replay_without_signals:${summaryPath}`);
      }
    }

    const strategyLabDossierDir = join(root, "strategy_lab_dossiers");
    if (existsSync(strategyLabDossierDir)) {
      const mdFiles = readdirSync(strategyLabDossierDir).filter((file) => file.endsWith(".md"));
      if (mdFiles.length === 0) warnings.push("strategy_lab_dossier_missing");
    }
  }

  if (existsSync(userOfflineRoot)) {
    const reports = buildUserOfflineIntakeReport(userOfflineRoot);
    if (reports.length === 0) warnings.push(klineReadyDatasetCount > 0 ? "legacy_user_offline_empty_info" : "no_real_offline_data_candidates");
    for (const report of reports) {
      checkedFiles.push(report.csvPath);
      if (report.metaExists) checkedFiles.push(report.metaPath);
      if (report.blockingReasons.includes("metadata_contains_forbidden_sensitive_key")) blocked.push(`user_offline_meta_sensitive_key:${report.metaPath}`);
      else if (!report.readyForTrial) warnings.push(`user_offline_pair_not_ready:${report.filename}`);
      if (report.csvExists && report.meta?.timeframe) {
        const imported = importOfflineMarketData(readFileSync(report.csvPath, "utf8"), {
          filename: report.csvPath,
          symbol: report.meta.symbol,
          timeframe: report.meta.timeframe,
          sourceLabel: report.meta.sourceLabel
        });
        const integrity = auditTimeSeriesIntegrity(imported.rows, report.meta.timeframe);
        const readiness = scoreRealDataReadiness({ intake: report, integrity });
        if (integrity.verdict === "reject") blocked.push(`time_series_integrity_reject:${report.filename}`);
        else if (integrity.verdict === "warning") warnings.push(`time_series_integrity_warning:${report.filename}`);
        if (readiness.verdict !== "ready_for_trial") warnings.push(`real_data_readiness_${readiness.verdict}:${report.filename}`);
      }
      if (report.readyForTrial && !existsSync(join(root, "real_offline_trials")) && !existsSync(join(root, "reports"))) warnings.push(`ready_for_trial_but_no_trial_result:${report.filename}`);
    }
  } else {
    warnings.push(klineReadyDatasetCount > 0 ? "legacy_user_offline_missing_info" : "user_offline_directory_missing");
  }

  const supersededPrefixes = [
    "repaired_",
    "v3_",
    "phase20_",
    "phase21_",
    "phase25_",
    "phase26_v42_",
    "phase26d_",
    "phase26f_"
  ];
  const staleMarkerPresent = (phase30AStale?.staleCount ?? 0) > 0;
  const activeWarnings = staleMarkerPresent
    ? warnings.filter((warning) => !supersededPrefixes.some((prefix) => warning.startsWith(prefix)))
    : warnings;
  const archivedCount = warnings.length - activeWarnings.length;
  if (archivedCount > 0) activeWarnings.push(`superseded_strategy_generation_warnings_archived:${archivedCount}`);
  const warningActions = [
    ...(activeWarnings.some((warning) => warning.includes("loss_denominator")) ? ["expand primary dual-account OOS replay until real HedgeCycle losses are observed; keep profit factor capped"] : []),
    ...(activeWarnings.some((warning) => warning.includes("legacy_user_offline")) ? ["legacy data/user_offline is informational because kline workspace datasets are active"] : []),
    ...(activeWarnings.some((warning) => warning.includes("stale") || warning.includes("superseded")) ? ["keep stale legacy artifacts diagnostic-only and use corrected HedgeCycle accounting for current decisions"] : []),
    ...(activeWarnings.length === 0 ? [] : ["do not enable API, testnet, live, or automated execution while warnings remain"])
  ];

  return {
    status: blocked.length > 0 ? "BLOCKED" : activeWarnings.length > 0 ? "WARNING" : "PASS",
    checkedFiles,
    warnings: activeWarnings,
    blocked,
    blockingReasons: blocked,
    nextRequiredActions: blocked.length > 0
      ? ["resolve BLOCKED research audit findings before continuing"]
      : activeWarnings.length > 0
        ? warningActions
        : ["continue offline research review"]
  };
}
