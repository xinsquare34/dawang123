import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { DualAccountConfig } from "./dualAccountModel.ts";
import type { HedgeCycle } from "./hedgeCycle.ts";
import type { HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import type { DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import type { HedgeExposureRiskReport } from "./hedgeExposureRisk.ts";
import type { DualLegExecutionSimulationResult } from "./dualLegExecutionSimulator.ts";
import type { DualAccountPaperReplayResult } from "./dualAccountPaperReplay.ts";
import type { HedgeCandidate } from "./hedgeCandidateRanking.ts";
import type { DualAccountPromotionDecision } from "./dualAccountPromotionGate.ts";
import type { StaleLegacyMetricsReport } from "./staleLegacyMetricsMarker.ts";

export interface DualAccountHedgeDossierInput {
  generatedAt: string;
  dualAccountConfig: DualAccountConfig;
  dataCoverageSummary: string;
  hedgeCycles: HedgeCycle[];
  hedgeCycleMetrics: HedgeCycleMetrics;
  rebateAudit: DualAccountRebateAudit;
  exposureRisk: HedgeExposureRiskReport;
  executionSimulations: DualLegExecutionSimulationResult[];
  paperReplay: DualAccountPaperReplayResult | null;
  hedgeCandidates: HedgeCandidate[];
  promotionDecision: DualAccountPromotionDecision;
  staleLegacyMetrics: StaleLegacyMetricsReport;
  requiredNextActions: string[];
}

export interface DualAccountHedgeDossierValidation {
  verdict: "pass" | "blocked";
  missingSections: string[];
  forbiddenWordsFound: string[];
}

const REQUIRED_SECTIONS = [
  "Executive Summary",
  "Safety Boundary",
  "Dual Account Configuration",
  "Data Coverage",
  "HedgeCycle Accounting",
  "Single-Leg Diagnostics",
  "Account-Level Diagnostics",
  "HedgeCycle Primary Metrics",
  "Hedge Ratio / Net Exposure",
  "Dual-Leg Execution Mismatch Simulation",
  "HedgeCycle Exit Rules",
  "Dual Account Rebate Dependency",
  "Dual Account Paper Replay",
  "Hedge Candidate Ranking",
  "Promotion Gate",
  "Stale Legacy Metrics",
  "Known Limitations",
  "Required Next Actions",
  "No Live Execution Notice"
];

export function generateDualAccountHedgeDossierMarkdown(input: DualAccountHedgeDossierInput): string {
  return `# Hermes Dual-Account Hedge Dossier

## Executive Summary
Primary evaluation is HedgeCycle / dual-account combined portfolio net result. Single-leg values are diagnostics only.

## Safety Boundary
Research / Backtest / Paper / Testnet-ready / No Live Execution. No account login, no credential storage, no real execution.

## Dual Account Configuration
- Account A: ${input.dualAccountConfig.accountA.role}, side=${input.dualAccountConfig.accountA.allowedSide}
- Account B: ${input.dualAccountConfig.accountB.role}, side=${input.dualAccountConfig.accountB.allowedSide}
- Mode: ${input.dualAccountConfig.mode}

## Data Coverage
${input.dataCoverageSummary}

## HedgeCycle Accounting
- HedgeCycle count: ${input.hedgeCycles.length}
- Primary net PnL: ${input.hedgeCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0).toFixed(6)}
- Net without rebate: ${input.hedgeCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0).toFixed(6)}

## Single-Leg Diagnostics
Long and short legs are diagnostics. They cannot be used as primary candidate ranking.

## Account-Level Diagnostics
Account A and Account B are virtual research accounts only.

## HedgeCycle Primary Metrics
- Win rate: ${(input.hedgeCycleMetrics.hedgeCycleWinRate * 100).toFixed(2)}%
- Win/loss ratio net: ${input.hedgeCycleMetrics.hedgeCycleWinLossRatioNet ?? "n/a"}
- Profit factor net: ${input.hedgeCycleMetrics.hedgeCycleProfitFactorNet ?? "n/a"}
- Expectancy net: ${input.hedgeCycleMetrics.hedgeCycleExpectancyNet.toFixed(6)}

## Hedge Ratio / Net Exposure
- Hedge ratio: ${input.exposureRisk.hedgeRatio.toFixed(4)}
- Net exposure pct: ${(input.exposureRisk.netExposurePct * 100).toFixed(2)}%
- Verdict: ${input.exposureRisk.exposureVerdict}

## Dual-Leg Execution Mismatch Simulation
Blocked scenarios: ${input.executionSimulations.filter((result) => result.verdict === "blocked").length}

## HedgeCycle Exit Rules
Cycle-level net stop has priority over single-leg take-profit diagnostics.

## Dual Account Rebate Dependency
- Dependency: ${input.rebateAudit.dependencyLevel}
- Verdict: ${input.rebateAudit.verdict}
- 60% rebate is a cost scenario, not alpha.

## Dual Account Paper Replay
${input.paperReplay ? `Replay verdict: ${input.paperReplay.verdict}` : "Dual-account paper replay is missing and limits promotion."}

## Hedge Candidate Ranking
Candidates: ${input.hedgeCandidates.length}. Ranking primary metric: HedgeCycle.

## Promotion Gate
Max allowed stage: ${input.promotionDecision.maxAllowedStage}

## Stale Legacy Metrics
Phase 15 single-account metrics are diagnostic-only. Stale markers: ${input.staleLegacyMetrics.staleCount}

## Known Limitations
Public historical Kline validation is offline research. Historical backtests do not imply future performance.

## Required Next Actions
${input.requiredNextActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier is offline historical research only. It is not investment advice and does not authorize live execution.
`;
}

export function generateDualAccountHedgeDossierJson(input: DualAccountHedgeDossierInput): Record<string, unknown> {
  return {
    dossierType: "dual_account_hedge",
    generatedAt: input.generatedAt,
    primaryEvaluationUnit: "HedgeCycle",
    singleLegMetricsStatus: "diagnostic_only",
    dualAccountConfig: input.dualAccountConfig,
    dataCoverageSummary: input.dataCoverageSummary,
    hedgeCycleMetrics: input.hedgeCycleMetrics,
    rebateAudit: input.rebateAudit,
    exposureRisk: input.exposureRisk,
    executionSimulations: input.executionSimulations,
    paperReplay: input.paperReplay,
    hedgeCandidates: input.hedgeCandidates,
    promotionDecision: input.promotionDecision,
    staleLegacyMetrics: input.staleLegacyMetrics,
    noLiveExecution: true
  };
}

export function validateDualAccountHedgeDossier(markdown: string): DualAccountHedgeDossierValidation {
  const missingSections = REQUIRED_SECTIONS.filter((section) => !markdown.includes(`## ${section}`));
  const forbiddenWordsFound = [...markdown.matchAll(/\b(BUY|SELL|GO LIVE|AUTO TRADE|GUARANTEED PROFIT|REAL EXECUTION READY)\b/gi)].map((match) => match[0]);
  return { verdict: missingSections.length > 0 || forbiddenWordsFound.length > 0 ? "blocked" : "pass", missingSections, forbiddenWordsFound };
}

export function saveDualAccountHedgeDossier(input: DualAccountHedgeDossierInput, root = "k线数据分析"): { markdownPath: string; jsonPath: string; validation: DualAccountHedgeDossierValidation } {
  const markdown = generateDualAccountHedgeDossierMarkdown(input);
  const json = generateDualAccountHedgeDossierJson(input);
  const markdownPath = join(root, "dossiers", "dual_account_hedge_dossier.md");
  const jsonPath = join(root, "dossiers", "dual_account_hedge_dossier.json");
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, markdown);
  writeFileSync(jsonPath, `${JSON.stringify(json, null, 2)}\n`);
  return { markdownPath, jsonPath, validation: validateDualAccountHedgeDossier(markdown) };
}
