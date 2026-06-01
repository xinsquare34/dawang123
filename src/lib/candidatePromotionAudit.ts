import type { PromotionLevel } from "./promotionGate.ts";

export interface CandidatePromotionAudit {
  candidateId: string;
  datasetId: string;
  strategyVersionId: string;
  candidateVerdict: string;
  rankingScore: number;
  dataSourceType: "synthetic" | "user_offline" | "unknown";
  hasRealData: boolean;
  hasOOS: boolean;
  hasWalkForward: boolean;
  hasTCA: boolean;
  hasExecutionSimulation: boolean;
  hasPaperReplay: boolean;
  hasSignalRegistry: boolean;
  hasFailureMemory: boolean;
  rebateDependency: "low" | "medium" | "high";
  executionFragility: "low" | "medium" | "high";
  riskBudgetBreaches: number;
  expectedMaxPromotionLevel: PromotionLevel | "needs_more_data" | "observe_only";
  grantedPromotionLevel: PromotionLevel | "needs_more_data" | "observe_only";
  capReasons: string[];
  verdict: "pass" | "warning" | "blocked";
}

const levelOrder: Record<string, number> = {
  L0_REJECTED: 0,
  needs_more_data: 1,
  L1_RESEARCH_ONLY: 1,
  observe_only: 2,
  L2_BACKTEST_PASS: 2,
  L3_WALK_FORWARD_PASS: 3,
  L4_COST_STRESS_PASS: 4,
  L5_PAPER_CANDIDATE: 5,
  L6_MANUAL_REVIEW_CANDIDATE: 6,
  L7_LIVE_PROHIBITED_IN_MVP: 7
};

function level(levelName: string): number {
  return levelOrder[levelName] ?? 0;
}

function cap(input: Omit<CandidatePromotionAudit, "expectedMaxPromotionLevel" | "capReasons" | "verdict">): { expectedMaxPromotionLevel: CandidatePromotionAudit["expectedMaxPromotionLevel"]; capReasons: string[] } {
  const capReasons: string[] = [];
  let expectedMaxPromotionLevel: CandidatePromotionAudit["expectedMaxPromotionLevel"] = "L5_PAPER_CANDIDATE";
  if (!input.hasRealData || input.dataSourceType !== "user_offline") {
    expectedMaxPromotionLevel = "needs_more_data";
    capReasons.push("no_real_offline_data");
  }
  if (!input.hasWalkForward || !input.hasOOS) {
    expectedMaxPromotionLevel = level(expectedMaxPromotionLevel) > level("L3_WALK_FORWARD_PASS") ? "L3_WALK_FORWARD_PASS" : expectedMaxPromotionLevel;
    capReasons.push("missing_oos_or_walk_forward");
  }
  if (!input.hasTCA || !input.hasExecutionSimulation) {
    expectedMaxPromotionLevel = level(expectedMaxPromotionLevel) > level("L3_WALK_FORWARD_PASS") ? "L3_WALK_FORWARD_PASS" : expectedMaxPromotionLevel;
    capReasons.push("missing_cost_or_execution_evidence");
  }
  if (!input.hasPaperReplay) {
    expectedMaxPromotionLevel = level(expectedMaxPromotionLevel) > level("L4_COST_STRESS_PASS") ? "L4_COST_STRESS_PASS" : expectedMaxPromotionLevel;
    capReasons.push("missing_paper_replay");
  }
  if (!input.hasSignalRegistry) {
    expectedMaxPromotionLevel = "observe_only";
    capReasons.push("missing_signal_registry");
  }
  if (input.rebateDependency === "high") {
    expectedMaxPromotionLevel = "L1_RESEARCH_ONLY";
    capReasons.push("rebate_dependency_high");
  }
  if (input.executionFragility === "high") {
    expectedMaxPromotionLevel = "observe_only";
    capReasons.push("execution_fragile");
  }
  if (input.riskBudgetBreaches > 0) {
    expectedMaxPromotionLevel = "L0_REJECTED";
    capReasons.push("risk_budget_breach");
  }
  if (!input.hasFailureMemory && input.candidateVerdict !== "needs_more_data") capReasons.push("failure_memory_missing_for_known_failures");
  return { expectedMaxPromotionLevel, capReasons: [...new Set(capReasons)] };
}

export function auditCandidatePromotion(input: Omit<CandidatePromotionAudit, "expectedMaxPromotionLevel" | "capReasons" | "verdict">): CandidatePromotionAudit {
  const capped = cap(input);
  const exceeds = level(input.grantedPromotionLevel) > level(capped.expectedMaxPromotionLevel);
  return {
    ...input,
    ...capped,
    verdict: exceeds ? "blocked" : capped.capReasons.includes("failure_memory_missing_for_known_failures") ? "warning" : "pass"
  };
}
