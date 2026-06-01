import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DualAccountBatchReplayResult } from "./dualAccountBatchReplayRunner.ts";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import type { HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import type { HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";
import type { DualAccountRobustnessScore } from "./dualAccountRobustnessScore.ts";
import type { DualAccountPaperReplayEligibility } from "./dualAccountPaperReplayEligibilityGate.ts";
import type { HedgeCandidateRerankingReport } from "./hedgeCandidateRanking.ts";
import type { DualAccountPromotionReevaluation } from "./dualAccountPromotionGate.ts";

export interface DualAccountPortfolioDossierInput {
  batchReplay: DualAccountBatchReplayResult;
  stability: HedgeCycleStabilityAuditReport;
  regime: HedgeCycleRegimeAuditReport;
  timeframe: HedgeCycleTimeframeConsistencyReport;
  robustness: DualAccountRobustnessScore;
  eligibility: DualAccountPaperReplayEligibility;
  reranking: HedgeCandidateRerankingReport;
  promotion: DualAccountPromotionReevaluation;
}

export function generateDualAccountPortfolioDossierMarkdown(input: DualAccountPortfolioDossierInput): string {
  return `# Hermes Dual Account Portfolio Dossier

## Dataset Coverage
Datasets replayed: ${input.batchReplay.executedCount}/${input.batchReplay.datasetCount}

## Dual Account Config
Account A and Account B are virtual research accounts only.

## HedgeCycle Accounting Summary
HedgeCycle count: ${input.batchReplay.aggregateHedgeCycleMetrics.hedgeCycleCount}

## Account A / Account B Diagnostics
Leg-level diagnostics are not primary ranking metrics.

## Combined Equity
Combined portfolio equity artifacts are saved for each replay.

## Hedge Ratio / Net Exposure
Aggregate exposure verdict: ${input.batchReplay.aggregateExposureRisk.exposureVerdict}

## Leg Mismatch Events
Mismatch audits are saved for each dataset replay.

## Dual Account Rebate Dependency
Dependency: ${input.batchReplay.aggregateRebateAudit.dependencyLevel}; verdict: ${input.batchReplay.aggregateRebateAudit.verdict}

## HedgeCycle Stability
Verdict: ${input.stability.verdict}; score: ${input.stability.stabilityScore}

## HedgeCycle Regime Audit
Verdict: ${input.regime.verdict}; blocked regimes: ${input.regime.blockedRegimes.join(",") || "none"}

## HedgeCycle Timeframe Consistency
Verdict: ${input.timeframe.verdict}; score: ${input.timeframe.consistencyScore}

## Hedge Candidate Re-Ranking
Verdict: ${input.reranking.verdict}; candidates: ${input.reranking.candidateCount}

## Dual Account Promotion Decision
Verdict: ${input.promotion.verdict}; max stage: ${input.promotion.decision.maxAllowedStage}

## Paper Replay Eligibility
Expanded paper replay eligible: ${input.eligibility.eligibleForExpandedPaperReplay}

## Required Next Actions
- Keep HedgeCycle as primary metric.
- Continue failed-breakout research before expanding paper replay.
- Keep live execution prohibited.

## No Live Execution Notice
This dossier is offline historical research only. It is not investment advice and does not authorize live execution.
`;
}

export function generateDualAccountPortfolioDossierJson(input: DualAccountPortfolioDossierInput): Record<string, unknown> {
  return { dossierType: "dual_account_portfolio", generatedAt: new Date().toISOString(), ...input, noLiveExecution: true };
}

export function validateDualAccountPortfolioDossier(markdown: string): { verdict: "pass" | "blocked"; forbiddenWordsFound: string[] } {
  const forbiddenWordsFound = [...markdown.matchAll(/\b(BUY|SELL|GO LIVE|AUTO TRADE|GUARANTEED PROFIT|REAL EXECUTION READY)\b/gi)].map((match) => match[0]);
  return { verdict: forbiddenWordsFound.length > 0 ? "blocked" : "pass", forbiddenWordsFound };
}

export function saveDualAccountPortfolioDossier(input: DualAccountPortfolioDossierInput, markdownPath = "k线数据分析/dossiers/dual_account_portfolio_dossier.md", jsonPath = "k线数据分析/dossiers/dual_account_portfolio_dossier.json"): { markdownPath: string; jsonPath: string; verdict: "pass" | "blocked" } {
  const markdown = generateDualAccountPortfolioDossierMarkdown(input);
  const json = generateDualAccountPortfolioDossierJson(input);
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, markdown);
  writeFileSync(jsonPath, `${JSON.stringify(json, null, 2)}\n`);
  return { markdownPath, jsonPath, verdict: validateDualAccountPortfolioDossier(markdown).verdict };
}
