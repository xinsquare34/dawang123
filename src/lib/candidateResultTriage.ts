import type { StrategyCandidate } from "./strategyCandidateRanking.ts";

export type CandidateTriageCategory =
  | "rejected_rebate_dependent"
  | "rejected_execution_fragile"
  | "rejected_risk_budget_breach"
  | "rejected_data_insufficient"
  | "observe_only"
  | "paper_replay_candidate"
  | "needs_more_data"
  | "human_review_required";

export interface CandidateTriageReport {
  totalCandidates: number;
  byCategory: Record<CandidateTriageCategory, number>;
  topReasons: string[];
  nextActions: string[];
  verdict: "reject" | "needs_more_data" | "observe_only" | "paper_replay_candidate" | "human_review_required";
}

const CATEGORIES: CandidateTriageCategory[] = [
  "rejected_rebate_dependent",
  "rejected_execution_fragile",
  "rejected_risk_budget_breach",
  "rejected_data_insufficient",
  "observe_only",
  "paper_replay_candidate",
  "needs_more_data",
  "human_review_required"
];

function classifyCandidate(candidate: StrategyCandidate, options: { hasRealData?: boolean; hasPaperReplay?: boolean }): CandidateTriageCategory {
  if (candidate.downgradeReasons.includes("rebate_dependency_high")) return "rejected_rebate_dependent";
  if (candidate.downgradeReasons.includes("execution_fragile")) return "rejected_execution_fragile";
  if (candidate.downgradeReasons.includes("risk_budget_breach")) return "rejected_risk_budget_breach";
  if (!options.hasRealData || candidate.datasets.length === 0) return "rejected_data_insufficient";
  if (candidate.verdict === "human_review_required") return "human_review_required";
  if (candidate.verdict === "paper_replay_candidate") return options.hasPaperReplay ? "paper_replay_candidate" : "needs_more_data";
  if (candidate.verdict === "observe_only") return "observe_only";
  if (candidate.verdict === "needs_more_data") return "needs_more_data";
  return "rejected_data_insufficient";
}

export function triageCandidateResults(candidates: StrategyCandidate[], options: { hasRealData?: boolean; hasPaperReplay?: boolean } = {}): CandidateTriageReport {
  const byCategory = Object.fromEntries(CATEGORIES.map((category) => [category, 0])) as Record<CandidateTriageCategory, number>;
  const reasons: string[] = [];
  for (const candidate of candidates) {
    const category = classifyCandidate(candidate, options);
    byCategory[category] += 1;
    reasons.push(...candidate.downgradeReasons);
  }
  const topReasons = [...new Set(reasons)].slice(0, 8);
  const nextActions = buildCandidateNextActions({ totalCandidates: candidates.length, byCategory, topReasons, nextActions: [], verdict: "needs_more_data" });
  const verdict: CandidateTriageReport["verdict"] =
    byCategory.human_review_required > 0 ? "human_review_required"
      : byCategory.paper_replay_candidate > 0 ? "paper_replay_candidate"
        : byCategory.observe_only > 0 ? "observe_only"
          : byCategory.needs_more_data > 0 || byCategory.rejected_data_insufficient > 0 ? "needs_more_data"
            : "reject";
  return { totalCandidates: candidates.length, byCategory, topReasons, nextActions, verdict };
}

export function summarizeCandidateTriage(report: CandidateTriageReport): string {
  return `candidates=${report.totalCandidates}; verdict=${report.verdict}; needs_more_data=${report.byCategory.needs_more_data}`;
}

export function buildCandidateNextActions(report: CandidateTriageReport): string[] {
  const actions: string[] = [];
  if (report.totalCandidates === 0) actions.push("run strategy lab pipeline on user offline data");
  if (report.byCategory.rejected_data_insufficient > 0 || report.byCategory.needs_more_data > 0) actions.push("add more user offline datasets and OOS validation");
  if (report.byCategory.rejected_rebate_dependent > 0) actions.push("reject or redesign rebate-dependent candidates");
  if (report.byCategory.rejected_execution_fragile > 0) actions.push("rerun execution quality simulation with conservative scenarios");
  if (report.byCategory.rejected_risk_budget_breach > 0) actions.push("tighten virtual risk budget before paper replay");
  if (report.byCategory.human_review_required > 0) actions.push("create human review item before any manual review candidate label");
  return actions.length > 0 ? actions : ["continue offline validation and keep no live execution boundary"];
}
