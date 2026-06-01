import type { ArtifactManifestIndex } from "./artifactManifest.ts";
import type { CostScenarioResult } from "./advancedCostModel.ts";
import type { DataLineageRecord } from "./dataLineage.ts";
import type { DatasetManifest } from "./datasetManifest.ts";
import type { ExperimentRecord } from "./experimentRegistry.ts";
import type { LocalBuildVerificationRecord } from "./localBuildVerification.ts";
import type { PortfolioRiskReport } from "./portfolioRisk.ts";
import type { PromotionDecision } from "./promotionGate.ts";
import type { ExperimentRunResult } from "./reproducibleRunner.ts";
import type { StrategyVersion } from "./strategyVersionRegistry.ts";
import type { TCAReport } from "./tca.ts";
import type { DataQualityReport, LiveReadinessScore, MultipleTestingLedger, PerformanceReport, PermutationResult, RebateAuditReport, SafetyStatus } from "./types.ts";
import type { UserOfflineIntakeReport } from "./userOfflineDataIntake.ts";
import type { LocalWalkForwardValidationResult } from "./validation.ts";
import type { SlippageSensitivityResult } from "./slippageSensitivity.ts";
import type { RebateSensitivityResult } from "./rebateSensitivity.ts";

export type StrategyFinalVerdict =
  | "REJECT"
  | "NEEDS_MORE_DATA"
  | "OBSERVE_ONLY"
  | "PAPER_SIMULATION"
  | "MANUAL_REVIEW_CANDIDATE"
  | "BLOCKED";

export interface StrategyJudgmentReport {
  reportId: string;
  generatedAt: string;
  strategyName: string;
  dataQuality: DataQualityReport;
  regimeSummary: string;
  backtestSummary: PerformanceReport;
  outOfSampleSummary: string;
  costSummary: {
    grossPnL: number;
    feePaid: number;
    rebateReceived: number;
    effectiveFee: number;
    slippageCost: number;
    fundingCost: number;
    withoutRebatePnL: number;
    netPnLAfterAllCosts: number;
  };
  rebateAudit: RebateAuditReport;
  hedgeSummary: string;
  permutationSummary: PermutationResult;
  blockPermutationSummary?: string;
  walkForwardSummary?: string;
  slippageSensitivitySummary?: string;
  rebateSensitivitySummary?: string;
  batchComparisonSummary?: string;
  paperReplaySummary?: string;
  knownLimitations?: string[];
  experimentRegistrySummary?: string;
  strategyVersionSummary?: string;
  marketRegimeCoverageSummary?: string;
  tcaSummary?: string;
  advancedCostScenarioSummary?: string;
  portfolioRiskSummary?: string;
  researchArtifactSummary?: string;
  promotionGateSummary?: string;
  institutionalReviewSummary?: string;
  featureStoreCoverageSummary?: string;
  signalRegistrySummary?: string;
  executionQualitySummary?: string;
  strategyDecaySummary?: string;
  backtestPaperComparatorSummary?: string;
  failureMemorySummary?: string;
  researchAgentNotesSummary?: string;
  humanReviewSummary?: string;
  strategyPortfolioSummary?: string;
  riskBudgetSummary?: string;
  modelGovernanceSummary?: string;
  strategyEntryLabSummary?: string;
  exitStrategyLabSummary?: string;
  stoplossMatrixSummary?: string;
  takeprofitMatrixSummary?: string;
  trailingStopMatrixSummary?: string;
  timeStopMatrixSummary?: string;
  positionSizingLabSummary?: string;
  feeRebateScenarioMatrixSummary?: string;
  fakeBreakoutFilterLabSummary?: string;
  strategyCandidateRankingSummary?: string;
  paperReplayClockSummary?: string;
  signalRegistryOutcomesSummary?: string;
  failureMemoryUpdatesSummary?: string;
  requiredNextExperiments?: string[];
  multipleTestingLedger: MultipleTestingLedger;
  safetyStatus: SafetyStatus;
  liveReadinessScore: LiveReadinessScore;
  finalVerdict: StrategyFinalVerdict;
  reasons: string[];
  nextRequiredActions: string[];
}

export interface InstitutionalResearchDossier {
  dossierId: string;
  generatedAt: string;
  executiveSummary: string;
  safetyStatus: SafetyStatus;
  localBuildVerification?: LocalBuildVerificationRecord;
  userOfflineDataIntake?: UserOfflineIntakeReport;
  datasetManifest: DatasetManifest;
  dataLineage: DataLineageRecord;
  strategyVersion: StrategyVersion;
  experimentRecord: ExperimentRecord;
  runResult: ExperimentRunResult;
  reproducibilitySummary: string;
  dataQualitySummary?: string;
  marketRegimeCoverageSummary?: string;
  backtestReport: PerformanceReport;
  walkForwardReport: LocalWalkForwardValidationResult;
  blockPermutationSummary: string;
  tcaReport: TCAReport;
  advancedCostScenarios: CostScenarioResult[];
  slippageSensitivityReport: SlippageSensitivityResult;
  rebateSensitivityReport: RebateSensitivityResult;
  portfolioRiskReport: PortfolioRiskReport;
  artifactManifest: ArtifactManifestIndex;
  promotionDecision: PromotionDecision;
  knownLimitations: string[];
  requiredNextActions: string[];
  finalVerdict: StrategyFinalVerdict;
}

function line(label: string, value: string | number | boolean): string {
  return `- ${label}: ${String(value)}`;
}

function sanitizeMarkdown(markdown: string): string {
  const forbidden = ["BUY", "SELL", "LONG NOW", "SHORT NOW", "GO LIVE", "AUTO TRADE", "guaranteed profit", "real execution ready"];
  let output = markdown;
  for (const token of forbidden) {
    output = output.replaceAll(token, "[PROHIBITED_RECOMMENDATION_REMOVED]");
  }
  return output;
}

export function generateStrategyJudgmentReportMarkdown(report: StrategyJudgmentReport): string {
  const finalVerdict = report.safetyStatus.blocked ? "BLOCKED" : report.finalVerdict;
  const sections = [
    "# Strategy Judgment Report",
    "",
    "## Safety Status",
    line("status", report.safetyStatus.status),
    line("message", report.safetyStatus.message),
    line("blocked", report.safetyStatus.blocked),
    "",
    "## Data Quality",
    line("rowCount", report.dataQuality.rowCount),
    line("startTime", report.dataQuality.startTime ?? "n/a"),
    line("endTime", report.dataQuality.endTime ?? "n/a"),
    line("dataCompletenessScore", report.dataQuality.dataCompletenessScore),
    line("verdict", report.dataQuality.verdict),
    "",
    "## Strategy Summary",
    line("strategyName", report.strategyName),
    line("regimeSummary", report.regimeSummary),
    "",
    "## Backtest Result",
    line("dataSource", report.backtestSummary.dataSource),
    line("grossReturn", report.backtestSummary.grossReturn),
    line("netReturn", report.backtestSummary.netReturn),
    line("tradeCount", report.backtestSummary.tradeCount),
    line("maxDrawdown", report.backtestSummary.maxDrawdown),
    line("profitFactor", report.backtestSummary.profitFactor),
    line("verdict", report.backtestSummary.verdict),
    "",
    "## Fee / Rebate / Slippage",
    line("grossPnL", report.costSummary.grossPnL),
    line("feePaid", report.costSummary.feePaid),
    line("rebateReceived", report.costSummary.rebateReceived),
    line("effectiveFee", report.costSummary.effectiveFee),
    line("slippageCost", report.costSummary.slippageCost),
    line("fundingCost", report.costSummary.fundingCost),
    line("withoutRebatePnL", report.costSummary.withoutRebatePnL),
    line("netPnLAfterAllCosts", report.costSummary.netPnLAfterAllCosts),
    "",
    "## Rebate Dependency Audit",
    line("rebateDependency", report.rebateAudit.rebateDependency),
    line("rebateDependencyScore", report.rebateAudit.rebateDependencyScore),
    line("rebatePnLShare", report.rebateAudit.rebatePnLShare),
    line("verdict", report.rebateAudit.verdict),
    line("reason", report.rebateAudit.reason),
    "",
    "## Hedge Effectiveness",
    line("summary", report.hedgeSummary),
    line("hedgeEffectiveness", report.backtestSummary.hedgeEffectiveness),
    line("netExposureAvg", report.backtestSummary.netExposureAvg),
    line("netExposureMax", report.backtestSummary.netExposureMax),
    "",
    "## Out-of-sample",
    report.outOfSampleSummary,
    "",
    "## Permutation Test",
    line("actualMetricName", report.permutationSummary.actualMetricName),
    line("actualMetric", report.permutationSummary.actualMetric),
    line("permutationCount", report.permutationSummary.permutationCount),
    line("tail", report.permutationSummary.tail),
    line("pValue", report.permutationSummary.pValue),
    line("verdict", report.permutationSummary.verdict),
    "",
    "## Walk-forward Validation",
    report.walkForwardSummary ?? "not_run",
    "",
    "## Block Permutation",
    report.blockPermutationSummary ?? "not_run",
    "",
    "## Slippage Sensitivity",
    report.slippageSensitivitySummary ?? "not_run",
    "",
    "## Rebate Sensitivity",
    report.rebateSensitivitySummary ?? "not_run",
    "",
    "## Batch Comparison",
    report.batchComparisonSummary ?? "not_run",
    "",
    "## Paper Replay Summary",
    report.paperReplaySummary ?? "not_run",
    "",
    "## Experiment Registry",
    report.experimentRegistrySummary ?? "not_recorded",
    "",
    "## Strategy Version",
    report.strategyVersionSummary ?? "not_recorded",
    "",
    "## Market Regime Coverage",
    report.marketRegimeCoverageSummary ?? "not_run",
    "",
    "## Transaction Cost Analysis",
    report.tcaSummary ?? "not_run",
    "",
    "## Advanced Cost Scenarios",
    report.advancedCostScenarioSummary ?? "not_run",
    "",
    "## Portfolio Risk Constraints",
    report.portfolioRiskSummary ?? "not_run",
    "",
    "## Research Artifacts",
    report.researchArtifactSummary ?? "not_saved",
    "",
    "## Promotion Gate Result",
    report.promotionGateSummary ?? "not_run",
    "",
    "## Institutional Review Summary",
    report.institutionalReviewSummary ?? "local research only; no real execution authorization",
    "",
    "## Feature Store Coverage",
    report.featureStoreCoverageSummary ?? "not_run",
    "",
    "## Signal Registry Summary",
    report.signalRegistrySummary ?? "not_run",
    "",
    "## Execution Quality Simulation",
    report.executionQualitySummary ?? "not_run",
    "",
    "## Strategy Decay Monitor",
    report.strategyDecaySummary ?? "not_run",
    "",
    "## Backtest vs Paper Comparator",
    report.backtestPaperComparatorSummary ?? "not_run",
    "",
    "## Failure Memory",
    report.failureMemorySummary ?? "not_run",
    "",
    "## Research Agent Notes",
    report.researchAgentNotesSummary ?? "not_run",
    "",
    "## Human Review",
    report.humanReviewSummary ?? "not_run",
    "",
    "## Strategy Portfolio",
    report.strategyPortfolioSummary ?? "not_run",
    "",
    "## Risk Budget",
    report.riskBudgetSummary ?? "not_run",
    "",
    "## Model Governance Summary",
    report.modelGovernanceSummary ?? "not_run",
    "",
    "## Strategy Entry Lab",
    report.strategyEntryLabSummary ?? "not_run",
    "",
    "## Exit Strategy Lab",
    report.exitStrategyLabSummary ?? "not_run",
    "",
    "## Stoploss Matrix",
    report.stoplossMatrixSummary ?? "not_run",
    "",
    "## Takeprofit Matrix",
    report.takeprofitMatrixSummary ?? "not_run",
    "",
    "## Trailing Stop Matrix",
    report.trailingStopMatrixSummary ?? "not_run",
    "",
    "## Time Stop Matrix",
    report.timeStopMatrixSummary ?? "not_run",
    "",
    "## Position Sizing Lab",
    report.positionSizingLabSummary ?? "not_run",
    "",
    "## Fee/Rebate Scenario Matrix",
    report.feeRebateScenarioMatrixSummary ?? "not_run",
    "",
    "## Fake Breakout Filter Lab",
    report.fakeBreakoutFilterLabSummary ?? "not_run",
    "",
    "## Strategy Candidate Ranking",
    report.strategyCandidateRankingSummary ?? "not_run",
    "",
    "## Paper Replay Clock",
    report.paperReplayClockSummary ?? "not_run",
    "",
    "## Signal Registry Outcomes",
    report.signalRegistryOutcomesSummary ?? "not_run",
    "",
    "## Failure Memory Updates",
    report.failureMemoryUpdatesSummary ?? "not_run",
    "",
    "## Required Next Experiments",
    ...(report.requiredNextExperiments ?? ["provide user offline CSV/meta", "run local build verification", "run paper replay with no live execution"]).map((item) => `- ${item}`),
    "",
    "## Multiple Testing Ledger",
    line("ledgerRequired", report.multipleTestingLedger.ledgerRequired),
    line("ledgerPresent", report.multipleTestingLedger.ledgerPresent),
    line("testedParameterSets", report.multipleTestingLedger.testedParameterSets),
    line("overfitWarning", report.multipleTestingLedger.overfitWarning),
    line("singlePointBestWarning", report.multipleTestingLedger.singlePointBestWarning),
    "",
    "## Live Readiness Score",
    line("score", report.liveReadinessScore.score),
    line("grade", report.liveReadinessScore.grade),
    line("canExecuteLive", report.liveReadinessScore.canExecuteLive),
    "",
    "## Final Verdict",
    finalVerdict,
    "",
    "## Required Next Actions",
    ...report.nextRequiredActions.map((action) => `- ${action}`),
    "",
    "## Known Limitations",
    ...(report.knownLimitations ?? ["synthetic data only", "no real exchange execution", "local research system only"]).map((item) => `- ${item}`),
    "",
    "## Reasons",
    ...report.reasons.map((reason) => `- ${reason}`)
  ].join("\n");

  return sanitizeMarkdown(sections);
}

export function generateInstitutionalResearchDossierMarkdown(dossier: InstitutionalResearchDossier): string {
  const sections = [
    "# Hermes Institutional Research Dossier",
    "",
    "## Executive Summary",
    dossier.executiveSummary,
    "",
    "## Safety Boundary",
    line("status", dossier.safetyStatus.status),
    line("blocked", dossier.safetyStatus.blocked),
    line("message", dossier.safetyStatus.message),
    "This is offline historical research only.",
    "This is not live trading.",
    "This does not use API keys.",
    "This does not submit real orders.",
    "Backtest results do not imply future performance.",
    "Promotion level is capped by data provenance, OOS, cost stress, and MVP safety boundary.",
    "",
    "## Local Build Verification",
    line("finalVerdict", dossier.localBuildVerification?.finalVerdict ?? "unverified"),
    line("npmInstallStatus", dossier.localBuildVerification?.npmInstallStatus ?? "not_run"),
    line("typecheckStatus", dossier.localBuildVerification?.typecheckStatus ?? "not_run"),
    line("buildStatus", dossier.localBuildVerification?.buildStatus ?? "not_run"),
    line("devServerStatus", dossier.localBuildVerification?.devServerStatus ?? "not_run"),
    line("userScreenshotRequired", dossier.localBuildVerification?.userScreenshotRequired ?? true),
    "",
    "## User Offline Data Intake",
    line("readyForTrial", dossier.userOfflineDataIntake?.readyForTrial ?? "not_checked"),
    line("contractVerdict", dossier.userOfflineDataIntake?.contractVerdict ?? "not_checked"),
    line("dataQualityVerdict", dossier.userOfflineDataIntake?.dataQualityVerdict ?? "not_checked"),
    line("blockingReasons", dossier.userOfflineDataIntake?.blockingReasons.join(",") ?? "not_checked"),
    "",
    "## Dataset Manifest",
    line("datasetId", dossier.datasetManifest.datasetId),
    line("sourceType", dossier.datasetManifest.sourceType),
    line("provenanceStatus", dossier.datasetManifest.provenanceStatus),
    line("promotionCap", dossier.datasetManifest.promotionCap),
    line("sha256", dossier.datasetManifest.sha256),
    line("rowCount", dossier.datasetManifest.rowCount),
    "",
    "## Data Quality",
    dossier.dataQualitySummary ?? `score=${dossier.datasetManifest.dataQualityScore}; warnings=${dossier.datasetManifest.warnings.join(",") || "none"}`,
    "",
    "## Data Lineage",
    line("datasetId", dossier.dataLineage.datasetId),
    line("transformType", dossier.dataLineage.transformType),
    line("inputHash", dossier.dataLineage.inputHash),
    line("outputHash", dossier.dataLineage.outputHash),
    "",
    "## Market Regime Coverage",
    dossier.marketRegimeCoverageSummary ?? dossier.datasetManifest.regimeCoverageSummary,
    "",
    "## Strategy Version",
    line("strategyId", dossier.strategyVersion.strategyId),
    line("version", dossier.strategyVersion.version),
    line("logicHash", dossier.strategyVersion.logicHash),
    line("parameterSchemaHash", dossier.strategyVersion.parameterSchemaHash),
    "",
    "## Experiment Registry",
    line("experimentId", dossier.experimentRecord.experimentId),
    line("parameterSetHash", dossier.experimentRecord.parameterSetHash),
    line("validationMethod", dossier.experimentRecord.validationMethod),
    "",
    "## Reproducibility",
    line("runId", dossier.runResult.runId),
    line("configHash", dossier.runResult.configHash),
    line("resultHash", dossier.runResult.resultHash),
    dossier.reproducibilitySummary,
    "",
    "## Backtest",
    line("strategyId", dossier.backtestReport.strategyId),
    line("netPnLAfterAllCosts", dossier.backtestReport.netPnLAfterAllCosts),
    line("tradeCount", dossier.backtestReport.tradeCount),
    line("verdict", dossier.backtestReport.verdict),
    "",
    "## Walk-forward",
    line("windows", dossier.walkForwardReport.windows.length),
    line("stabilityScore", dossier.walkForwardReport.stabilityScore),
    line("verdict", dossier.walkForwardReport.verdict),
    "",
    "## Block Permutation",
    dossier.blockPermutationSummary,
    "",
    "## TCA",
    line("totalCost", dossier.tcaReport.totalCost),
    line("netPnLAfterTotalCost", dossier.tcaReport.netPnLAfterTotalCost),
    line("costFragility", dossier.tcaReport.costFragility),
    line("verdict", dossier.tcaReport.verdict),
    "",
    "## Advanced Cost Scenarios",
    ...dossier.advancedCostScenarios.map((scenario) => `- ${scenario.scenarioName}: netPnL=${scenario.netPnL} verdict=${scenario.verdict}`),
    "",
    "## Slippage Sensitivity",
    line("breakEvenSlippage", dossier.slippageSensitivityReport.breakEvenSlippage ?? "n/a"),
    line("verdict", dossier.slippageSensitivityReport.verdict),
    "",
    "## Rebate Sensitivity",
    line("rebateBreakEvenPoint", dossier.rebateSensitivityReport.rebateBreakEvenPoint ?? "n/a"),
    line("verdict", dossier.rebateSensitivityReport.verdict),
    "",
    "## Portfolio Risk",
    line("riskVerdict", dossier.portfolioRiskReport.riskVerdict),
    line("exposureBreachCount", dossier.portfolioRiskReport.exposureBreachCount),
    line("drawdownBreachCount", dossier.portfolioRiskReport.drawdownBreachCount),
    "",
    "## Artifact Manifest",
    line("totalCount", dossier.artifactManifest.totalCount),
    line("integrityStatus", dossier.artifactManifest.integrityStatus),
    ...dossier.artifactManifest.artifacts.map((artifact) => `- ${artifact.artifactId}: ${artifact.sha256} ${artifact.integrityVerified}`),
    "",
    "## Promotion Decision",
    line("requestedLevel", dossier.promotionDecision.requestedLevel),
    line("grantedLevel", dossier.promotionDecision.grantedLevel),
    line("capReason", dossier.promotionDecision.capReason),
    line("liveAllowed", dossier.promotionDecision.liveAllowed),
    "",
    "## Known Limitations",
    ...dossier.knownLimitations.map((item) => `- ${item}`),
    "",
    "## Required Next Actions",
    ...dossier.requiredNextActions.map((item) => `- ${item}`),
    "",
    "## Final Verdict",
    dossier.finalVerdict
    ,
    "",
    "## Strategy Entry Lab",
    "not_run",
    "",
    "## Exit Strategy Lab",
    "not_run",
    "",
    "## Stoploss Matrix",
    "not_run",
    "",
    "## Takeprofit Matrix",
    "not_run",
    "",
    "## Trailing Stop Matrix",
    "not_run",
    "",
    "## Time Stop Matrix",
    "not_run",
    "",
    "## Position Sizing Lab",
    "not_run",
    "",
    "## Fee/Rebate Scenario Matrix",
    "60pct rebate remains a cost scenario, not alpha.",
    "",
    "## Fake Breakout Filter Lab",
    "not_run",
    "",
    "## Strategy Candidate Ranking",
    "not_run",
    "",
    "## Paper Replay Clock",
    "not_run",
    "",
    "## Signal Registry Outcomes",
    "not_run",
    "",
    "## Failure Memory Updates",
    "not_run",
    "",
    "## Required Next Experiments",
    "- provide real offline CSV/meta",
    "- run first real offline trial",
    "- keep no live execution boundary"
  ].join("\n");

  return sanitizeMarkdown(sections);
}

export function generateInstitutionalResearchDossierJson(dossier: InstitutionalResearchDossier): string {
  return `${JSON.stringify(dossier, null, 2)}\n`;
}
