import test from "node:test";
import assert from "node:assert/strict";
import { createStrategyCandidate } from "../src/lib/strategyCandidateRanking.ts";
import { buildCandidateNextActions, summarizeCandidateTriage, triageCandidateResults } from "../src/lib/candidateResultTriage.ts";

function candidate(overrides: Partial<Parameters<typeof createStrategyCandidate>[0]["scoreInputs"]> = {}, datasets = ["d1", "d2"]) {
  return createStrategyCandidate({
    candidateId: `c_${Math.random()}`,
    strategyFamily: "trend_momentum",
    entryRuleId: "entry",
    exitRuleIds: ["exit"],
    stoplossConfig: {},
    takeprofitConfig: {},
    trailingConfig: {},
    timeStopConfig: {},
    sizingRuleId: "fixed",
    costScenario: "normal",
    datasets,
    scoreInputs: {
      netAfterCost: 20,
      maxDrawdown: 0.05,
      stabilityScore: 80,
      crossRegimeScore: 80,
      multiTimeframeScore: 80,
      executionFragilityScore: 10,
      rebateDependencyScore: 0.1,
      failureCount: 0,
      riskBudgetBreaches: 0,
      ...overrides
    }
  });
}

test("candidate triage flags rebate dependency", () => {
  const report = triageCandidateResults([candidate({ rebateDependencyScore: 0.8 })], { hasRealData: true, hasPaperReplay: true });
  assert.equal(report.byCategory.rejected_rebate_dependent, 1);
});

test("candidate triage flags execution fragility", () => {
  const report = triageCandidateResults([candidate({ executionFragilityScore: 80 })], { hasRealData: true, hasPaperReplay: true });
  assert.equal(report.byCategory.rejected_execution_fragile, 1);
});

test("candidate triage flags risk budget breach", () => {
  const report = triageCandidateResults([candidate({ riskBudgetBreaches: 1 })], { hasRealData: true, hasPaperReplay: true });
  assert.equal(report.byCategory.rejected_risk_budget_breach, 1);
});

test("candidate triage prevents paper candidate without paper replay", () => {
  const report = triageCandidateResults([candidate()], { hasRealData: true, hasPaperReplay: false });
  assert.ok(report.byCategory.needs_more_data >= 1 || report.byCategory.human_review_required >= 1);
});

test("candidate triage summary is explicit", () => {
  assert.match(summarizeCandidateTriage(triageCandidateResults([])), /candidates=0/);
});

test("candidate triage next actions include data when no candidates", () => {
  assert.ok(buildCandidateNextActions(triageCandidateResults([])).some((item) => item.includes("strategy lab")));
});
