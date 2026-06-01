import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePaperReplayEligibility } from "../src/lib/paperReplayEligibilityGate.ts";

test("paper replay eligibility blocks single dataset", () => {
  const result = evaluatePaperReplayEligibility({ candidateId: "c1", datasetCount: 1, timeframeCount: 2, crossRegimeVerdict: "pass" });
  assert.equal(result.eligibleForPaperReplay, false);
  assert.ok(result.blockingReasons.includes("single_dataset_not_eligible_for_paper_replay"));
});

test("paper replay eligibility blocks high rebate dependency", () => {
  assert.ok(evaluatePaperReplayEligibility({ candidateId: "c1", datasetCount: 2, timeframeCount: 2, rebateDependencyHigh: true, crossRegimeVerdict: "pass" }).blockingReasons.includes("rebate_dependency_high"));
});

test("paper replay eligibility blocks execution fragility", () => {
  assert.ok(evaluatePaperReplayEligibility({ candidateId: "c1", datasetCount: 2, timeframeCount: 2, executionFragilityHigh: true, crossRegimeVerdict: "pass" }).blockingReasons.includes("execution_fragility_high"));
});

test("paper replay eligibility blocks risk breach", () => {
  assert.ok(evaluatePaperReplayEligibility({ candidateId: "c1", datasetCount: 2, timeframeCount: 2, riskBudgetBreach: true, crossRegimeVerdict: "pass" }).blockingReasons.includes("risk_budget_breach"));
});

test("paper replay eligibility can pass for offline paper expansion", () => {
  const result = evaluatePaperReplayEligibility({ candidateId: "c1", datasetCount: 3, timeframeCount: 2, crossRegimeVerdict: "pass", hasHumanReview: true });
  assert.equal(result.eligibleForPaperReplay, true);
});
