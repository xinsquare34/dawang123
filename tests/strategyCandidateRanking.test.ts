import test from "node:test";
import assert from "node:assert/strict";
import { createStrategyCandidate, rankStrategyCandidates, summarizeCandidateRanking } from "../src/lib/strategyCandidateRanking.ts";

function candidate(overrides = {}) {
  return createStrategyCandidate({
    candidateId: "c1",
    strategyFamily: "trend_momentum",
    entryRuleId: "entry",
    exitRuleIds: ["exit"],
    stoplossConfig: {},
    takeprofitConfig: {},
    trailingConfig: {},
    timeStopConfig: {},
    sizingRuleId: "size",
    costScenario: "normal",
    datasets: ["d1", "d2"],
    scoreInputs: { netAfterCost: 20, maxDrawdown: 0.1, stabilityScore: 80, crossRegimeScore: 75, multiTimeframeScore: 70, executionFragilityScore: 10, rebateDependencyScore: 0.1, failureCount: 0, riskBudgetBreaches: 0 },
    ...overrides
  });
}

test("strategy candidate ranking computes total score", () => {
  assert.ok(candidate().scoreComponents.totalScore > 0);
});

test("strategy candidate ranking downgrades single dataset", () => {
  assert.equal(candidate({ datasets: ["d1"] }).verdict, "needs_more_data");
});

test("strategy candidate ranking rejects rebate dependency", () => {
  assert.equal(candidate({ scoreInputs: { netAfterCost: 20, maxDrawdown: 0.1, stabilityScore: 80, crossRegimeScore: 75, multiTimeframeScore: 70, executionFragilityScore: 10, rebateDependencyScore: 0.8, failureCount: 0, riskBudgetBreaches: 0 } }).verdict, "reject");
});

test("strategy candidate ranking downgrades execution fragile", () => {
  assert.equal(candidate({ scoreInputs: { netAfterCost: 20, maxDrawdown: 0.1, stabilityScore: 80, crossRegimeScore: 75, multiTimeframeScore: 70, executionFragilityScore: 80, rebateDependencyScore: 0.1, failureCount: 0, riskBudgetBreaches: 0 } }).verdict, "observe_only");
});

test("strategy candidate ranking summarizes candidates", () => {
  const summary = summarizeCandidateRanking(rankStrategyCandidates([candidate(), candidate({ candidateId: "c2", datasets: ["d1"] })]));
  assert.equal(summary.total, 2);
});
