import test from "node:test";
import assert from "node:assert/strict";
import { auditCandidatePromotion } from "../src/lib/candidatePromotionAudit.ts";

function base(overrides = {}) {
  return auditCandidatePromotion({
    candidateId: "c1",
    datasetId: "d1",
    strategyVersionId: "v1",
    candidateVerdict: "paper_replay_candidate",
    rankingScore: 80,
    dataSourceType: "user_offline",
    hasRealData: true,
    hasOOS: true,
    hasWalkForward: true,
    hasTCA: true,
    hasExecutionSimulation: true,
    hasPaperReplay: true,
    hasSignalRegistry: true,
    hasFailureMemory: true,
    rebateDependency: "low",
    executionFragility: "low",
    riskBudgetBreaches: 0,
    grantedPromotionLevel: "L5_PAPER_CANDIDATE",
    ...overrides
  });
}

test("candidate promotion audit passes valid offline evidence", () => {
  assert.equal(base().verdict, "pass");
});

test("candidate promotion audit caps no real data", () => {
  assert.equal(base({ hasRealData: false, dataSourceType: "synthetic", grantedPromotionLevel: "L5_PAPER_CANDIDATE" }).verdict, "blocked");
});

test("candidate promotion audit caps missing paper replay", () => {
  assert.equal(base({ hasPaperReplay: false, grantedPromotionLevel: "L5_PAPER_CANDIDATE" }).expectedMaxPromotionLevel, "L4_COST_STRESS_PASS");
});

test("candidate promotion audit caps rebate dependency", () => {
  assert.equal(base({ rebateDependency: "high" }).expectedMaxPromotionLevel, "L1_RESEARCH_ONLY");
});

test("candidate promotion audit caps execution fragility", () => {
  assert.equal(base({ executionFragility: "high" }).expectedMaxPromotionLevel, "observe_only");
});

test("candidate promotion audit rejects risk budget breach", () => {
  assert.equal(base({ riskBudgetBreaches: 1 }).expectedMaxPromotionLevel, "L0_REJECTED");
});
