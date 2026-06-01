import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface DualAccountRepairDossierInput {
  failureAttribution: unknown;
  repairedRanking: unknown;
  repairedReplaySummary: unknown;
  repairedStability: { verdict?: string; reasons?: string[] };
  repairedRegime: { verdict?: string; blockedRegimes?: string[] };
  repairedRobustness: { verdict?: string; totalScore?: number; reasons?: string[] };
  repairedPromotion: { verdict?: string; reasons?: string[] };
}

export interface DualAccountRepairDossier {
  generatedAt: string;
  title: "Hermes Dual-Account Hedge Repair Dossier";
  noLiveExecution: true;
  sections: string[];
  input: DualAccountRepairDossierInput;
  verdict: "pass" | "warning" | "blocked";
  forbiddenWordsFound: string[];
}

const REQUIRED_SECTIONS = [
  "Phase 17 Failure Summary",
  "Repair Targets",
  "Failed Breakout Defense v2",
  "Retest Hedge Entry",
  "Cost-Positive Hedge Filter",
  "Rebate Dependency Reduction",
  "HedgeCycle Exit Repair",
  "Hedge Ratio Rebalance Logic",
  "Leg Mismatch Defense",
  "Repaired Candidate Ranking",
  "Repaired Replay Results",
  "Repaired Stability Audit",
  "Repaired Regime Audit",
  "Repaired Robustness",
  "Promotion Re-Evaluation",
  "Remaining Blockers",
  "No Live Execution Notice"
];

function forbiddenWords(text: string): string[] {
  return ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"].filter((word) => text.includes(word));
}

export function generateDualAccountRepairDossierMarkdown(input: DualAccountRepairDossierInput): string {
  const stabilityReasons = input.repairedStability.reasons?.join(", ") || "none";
  const blockedRegimes = input.repairedRegime.blockedRegimes?.join(", ") || "none";
  const robustnessReasons = input.repairedRobustness.reasons?.join(", ") || "none";
  const promotionReasons = input.repairedPromotion.reasons?.join(", ") || "none";
  return `# Hermes Dual-Account Hedge Repair Dossier

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Phase 17 Failure Summary
Phase 17 failed under HedgeCycle primary accounting due to negative net expectancy, weak net profit factor, high rebate dependency, and failed_breakout regime blocking.

## Repair Targets
The repair targets are cost-positive HedgeCycle entry, retest confirmation, failed_breakout defense, lower rebate dependency, combination-level exit repair, hedge ratio rebalance, and leg mismatch defense.

## Failed Breakout Defense v2
The repaired flow waits for retest confirmation, blocks high wick rejection, and allows protection-only or observe-only behavior when failed_breakout risk is high.

## Retest Hedge Entry
Direct breakout chasing is not a primary candidate. Repaired entry requires retest evidence and positive expected edge after no-rebate cost buffer.

## Cost-Positive Hedge Filter
Expected HedgeCycle edge must exceed no-rebate cost buffer before a repaired candidate can be replayed.

## Rebate Dependency Reduction
Low-margin churn is filtered before replay. The 60% rebate remains a cost scenario only.

## HedgeCycle Exit Repair
Exit decisions prioritize combined HedgeCycle net risk over single-leg diagnostics.

## Hedge Ratio Rebalance Logic
Hedge ratio and net exposure drift are handled as simulated research actions only.

## Leg Mismatch Defense
One-leg missing and timeout mismatch states block or close the simulated HedgeCycle in research replay.

## Repaired Candidate Ranking
Ranking remains HedgeCycle-primary. Single-leg metrics are diagnostic only.

## Repaired Replay Results
Repaired replay artifacts are stored in k线数据分析/dual_account_replays_repaired/.

## Repaired Stability Audit
Verdict: ${input.repairedStability.verdict ?? "not_run"}

Reasons: ${stabilityReasons}

## Repaired Regime Audit
Verdict: ${input.repairedRegime.verdict ?? "not_run"}

Blocked regimes: ${blockedRegimes}

## Repaired Robustness
Verdict: ${input.repairedRobustness.verdict ?? "not_run"}

Score: ${input.repairedRobustness.totalScore ?? "not_run"}

Reasons: ${robustnessReasons}

## Promotion Re-Evaluation
Verdict: ${input.repairedPromotion.verdict ?? "not_run"}

Reasons: ${promotionReasons}

## Remaining Blockers
Any negative HedgeCycle expectancy, weak net profit factor, high rebate dependency, failed regime audit, or missing human review remains a blocker for progression.

## No Live Execution Notice
This dossier is offline historical research only. It uses no account login, no private endpoint, no credential, no real order, and no automatic trading.
`;
}

export function validateDualAccountRepairDossier(markdown: string): { verdict: "pass" | "blocked"; missingSections: string[]; forbiddenWordsFound: string[] } {
  const missingSections = REQUIRED_SECTIONS.filter((section) => !markdown.includes(`## ${section}`));
  const forbiddenWordsFound = forbiddenWords(markdown);
  return { verdict: missingSections.length > 0 || forbiddenWordsFound.length > 0 ? "blocked" : "pass", missingSections, forbiddenWordsFound };
}

function readJsonOrNull(path: string): unknown {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}

export function generateAndSaveDualAccountRepairDossier(outputMarkdown = "k线数据分析/dossiers/dual_account_repair_dossier.md", outputJson = "k线数据分析/dossiers/dual_account_repair_dossier.json"): DualAccountRepairDossier {
  const input: DualAccountRepairDossierInput = {
    failureAttribution: readJsonOrNull("k线数据分析/indexes/hedge_failure_attribution.json"),
    repairedRanking: readJsonOrNull("k线数据分析/indexes/repaired_hedge_candidate_ranking.json"),
    repairedReplaySummary: readJsonOrNull("k线数据分析/indexes/repaired_dual_account_replay_index.json"),
    repairedStability: (readJsonOrNull("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json") ?? {}) as { verdict?: string; reasons?: string[] },
    repairedRegime: (readJsonOrNull("k线数据分析/indexes/repaired_hedge_cycle_regime_audit.json") ?? {}) as { verdict?: string; blockedRegimes?: string[] },
    repairedRobustness: (readJsonOrNull("k线数据分析/indexes/repaired_dual_account_robustness_score.json") ?? {}) as { verdict?: string; totalScore?: number; reasons?: string[] },
    repairedPromotion: (readJsonOrNull("k线数据分析/indexes/repaired_dual_account_promotion.json") ?? {}) as { verdict?: string; reasons?: string[] }
  };
  const markdown = generateDualAccountRepairDossierMarkdown(input);
  const validation = validateDualAccountRepairDossier(markdown);
  const dossier: DualAccountRepairDossier = {
    generatedAt: new Date().toISOString(),
    title: "Hermes Dual-Account Hedge Repair Dossier",
    noLiveExecution: true,
    sections: REQUIRED_SECTIONS,
    input,
    verdict: validation.verdict,
    forbiddenWordsFound: validation.forbiddenWordsFound
  };
  mkdirSync(dirname(outputMarkdown), { recursive: true });
  writeFileSync(outputMarkdown, markdown);
  writeFileSync(outputJson, `${JSON.stringify(dossier, null, 2)}\n`);
  return dossier;
}
