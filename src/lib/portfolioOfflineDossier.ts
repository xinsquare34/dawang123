import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { CrossDatasetStabilityReport } from "./crossDatasetStability.ts";
import type { CrossRegimePerformanceReport } from "./crossRegimeAudit.ts";
import type { MultiTimeframeConsistencyReport } from "./multiTimeframeConsistency.ts";
import type { StrategyRobustnessScore } from "./strategyRobustnessScore.ts";
import type { SafetyStatus } from "./types.ts";

export interface PortfolioOfflineDossier {
  dossierId: string;
  generatedAt: string;
  strategyName: string;
  strategyVersionId: string;
  datasetCount: number;
  symbols: string[];
  timeframes: string[];
  crossDatasetStability: CrossDatasetStabilityReport;
  crossRegimePerformance: CrossRegimePerformanceReport;
  multiTimeframeConsistency: MultiTimeframeConsistencyReport;
  portfolioRiskSummary: string;
  tcaSummary: string;
  rebateDependencySummary: string;
  promotionSummary: string;
  robustnessScore: StrategyRobustnessScore;
  safetyStatus: SafetyStatus;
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
  finalInstitutionalVerdict: "REJECT" | "NEEDS_MORE_DATA" | "RESEARCH_ONLY" | "PAPER_CANDIDATE" | "MANUAL_REVIEW_CANDIDATE";
  requiredNextActions: string[];
}

export interface PortfolioOfflineDossierExport {
  markdownPath: string;
  jsonPath: string;
}

function sanitize(text: string): string {
  return text.replace(/\b(BUY|SELL|GO LIVE|AUTO TRADE|GUARANTEED PROFIT)\b/gi, "[removed]");
}

export function createPortfolioOfflineDossier(input: Omit<PortfolioOfflineDossier, "dossierId" | "generatedAt" | "finalInstitutionalVerdict" | "requiredNextActions">): PortfolioOfflineDossier {
  const finalInstitutionalVerdict =
    input.safetyStatus.blocked || input.robustnessScore.verdict === "reject" ? "REJECT"
      : input.robustnessScore.verdict === "needs_more_data" ? "NEEDS_MORE_DATA"
        : input.robustnessScore.verdict === "paper_candidate" ? "PAPER_CANDIDATE"
          : input.robustnessScore.verdict === "manual_review_candidate" ? "MANUAL_REVIEW_CANDIDATE"
            : "RESEARCH_ONLY";
  const requiredNextActions = [
    ...(input.datasetCount < 2 ? ["add more user offline datasets"] : []),
    ...(input.crossRegimePerformance.verdict === "needs_more_data" ? ["add more regime coverage"] : []),
    ...(input.multiTimeframeConsistency.verdict === "needs_more_data" ? ["add more timeframes"] : []),
    ...(input.robustnessScore.verdict === "needs_more_data" ? ["complete local offline validation"] : []),
    "maintain no live execution boundary"
  ];
  return {
    ...input,
    dossierId: `portfolio_dossier_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    finalInstitutionalVerdict,
    requiredNextActions: [...new Set(requiredNextActions)]
  };
}

export function generatePortfolioOfflineDossierMarkdown(dossier: PortfolioOfflineDossier): string {
  return sanitize([
    "# Hermes Portfolio Offline Research Dossier",
    "",
    "Research / Backtest / Paper / Testnet-ready / No Live Execution",
    "",
    "## Executive Summary",
    `Strategy ${dossier.strategyName}@${dossier.strategyVersionId}; datasets=${dossier.datasetCount}; verdict=${dossier.finalInstitutionalVerdict}. Offline historical research only. Not investment advice.`,
    "",
    "## Safety Boundary",
    `${dossier.safetyStatus.status}: ${dossier.safetyStatus.message}`,
    "",
    "## Dataset Coverage",
    `Symbols: ${dossier.symbols.join(",") || "none"}`,
    `Timeframes: ${dossier.timeframes.join(",") || "none"}`,
    "",
    "## Cross Dataset Stability",
    `score=${dossier.crossDatasetStability.stabilityScore}; verdict=${dossier.crossDatasetStability.verdict}; reasons=${dossier.crossDatasetStability.reasons.join(",") || "none"}`,
    "",
    "## Cross Regime Performance",
    `verdict=${dossier.crossRegimePerformance.verdict}; blocked=${dossier.crossRegimePerformance.blockedRegimes.join(",") || "none"}`,
    "",
    "## Multi Timeframe Consistency",
    `score=${dossier.multiTimeframeConsistency.consistencyScore}; verdict=${dossier.multiTimeframeConsistency.verdict}`,
    "",
    "## TCA Summary",
    dossier.tcaSummary,
    "",
    "## Rebate Dependency Summary",
    dossier.rebateDependencySummary,
    "",
    "## Portfolio Risk Summary",
    dossier.portfolioRiskSummary,
    "",
    "## Promotion Summary",
    dossier.promotionSummary,
    "",
    "## Feature Store Coverage",
    dossier.featureStoreCoverageSummary ?? "not_run",
    "",
    "## Signal Registry Summary",
    dossier.signalRegistrySummary ?? "not_run",
    "",
    "## Execution Quality Simulation",
    dossier.executionQualitySummary ?? "not_run",
    "",
    "## Strategy Decay Monitor",
    dossier.strategyDecaySummary ?? "not_run",
    "",
    "## Backtest vs Paper Comparator",
    dossier.backtestPaperComparatorSummary ?? "not_run",
    "",
    "## Failure Memory",
    dossier.failureMemorySummary ?? "not_run",
    "",
    "## Research Agent Notes",
    dossier.researchAgentNotesSummary ?? "not_run",
    "",
    "## Human Review",
    dossier.humanReviewSummary ?? "not_run",
    "",
    "## Strategy Portfolio",
    dossier.strategyPortfolioSummary ?? "not_run",
    "",
    "## Risk Budget",
    dossier.riskBudgetSummary ?? "not_run",
    "",
    "## Model Governance Summary",
    dossier.modelGovernanceSummary ?? "not_run",
    "",
    "## Strategy Entry Lab",
    dossier.strategyEntryLabSummary ?? "not_run",
    "",
    "## Exit Strategy Lab",
    dossier.exitStrategyLabSummary ?? "not_run",
    "",
    "## Stoploss Matrix",
    dossier.stoplossMatrixSummary ?? "not_run",
    "",
    "## Takeprofit Matrix",
    dossier.takeprofitMatrixSummary ?? "not_run",
    "",
    "## Trailing Stop Matrix",
    dossier.trailingStopMatrixSummary ?? "not_run",
    "",
    "## Time Stop Matrix",
    dossier.timeStopMatrixSummary ?? "not_run",
    "",
    "## Position Sizing Lab",
    dossier.positionSizingLabSummary ?? "not_run",
    "",
    "## Fee/Rebate Scenario Matrix",
    dossier.feeRebateScenarioMatrixSummary ?? "not_run",
    "",
    "## Fake Breakout Filter Lab",
    dossier.fakeBreakoutFilterLabSummary ?? "not_run",
    "",
    "## Strategy Candidate Ranking",
    dossier.strategyCandidateRankingSummary ?? "not_run",
    "",
    "## Paper Replay Clock",
    dossier.paperReplayClockSummary ?? "not_run",
    "",
    "## Signal Registry Outcomes",
    dossier.signalRegistryOutcomesSummary ?? "not_run",
    "",
    "## Failure Memory Updates",
    dossier.failureMemoryUpdatesSummary ?? "not_run",
    "",
    "## Required Next Experiments",
    ...(dossier.requiredNextExperiments ?? ["provide user offline CSV/meta", "run paper replay foundation", "keep no live execution boundary"]).map((item) => `- ${item}`),
    "",
    "## Strategy Robustness Score",
    `total=${dossier.robustnessScore.totalScore}; verdict=${dossier.robustnessScore.verdict}`,
    "",
    "## Known Limitations",
    "- Offline historical research does not imply future performance.",
    "- User offline data provenance still constrains promotion.",
    "- MVP live execution remains prohibited.",
    "",
    "## Required Next Actions",
    ...dossier.requiredNextActions.map((action) => `- ${action}`)
  ].join("\n"));
}

export function exportPortfolioOfflineDossier(input: {
  dossier: PortfolioOfflineDossier;
  outputDir?: string;
}): PortfolioOfflineDossierExport {
  const outputDir = input.outputDir ?? "data/research/portfolio_dossiers";
  mkdirSync(outputDir, { recursive: true });
  const markdownPath = join(outputDir, `${input.dossier.dossierId}.md`);
  const jsonPath = join(outputDir, `${input.dossier.dossierId}.json`);
  writeFileSync(markdownPath, generatePortfolioOfflineDossierMarkdown(input.dossier));
  writeFileSync(jsonPath, `${JSON.stringify(input.dossier, null, 2)}\n`);
  return { markdownPath, jsonPath };
}
