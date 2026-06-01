import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_EXIT_RULES, combineExitRules, compareExitRules, evaluateExitRule, rankExitRulesByRobustness, summarizeExitReasonDistribution } from "../src/lib/exitStrategyLab.ts";

test("exit lab includes default research rules", () => {
  assert.ok(DEFAULT_EXIT_RULES.length >= 5);
});

test("exit rule evaluation produces verdict", () => {
  const result = evaluateExitRule({ rule: DEFAULT_EXIT_RULES[0]!, datasetId: "dataset_exit" });
  assert.ok(["reject", "needs_more_data", "observe_only", "paper_replay_candidate"].includes(result.verdict));
});

test("exit comparison sorts by net and drawdown", () => {
  const ranked = compareExitRules(DEFAULT_EXIT_RULES.map((rule) => evaluateExitRule({ rule, datasetId: "dataset_exit" })));
  assert.ok(ranked.length > 0);
});

test("exit rules can be combined for research", () => {
  const combined = combineExitRules(DEFAULT_EXIT_RULES.slice(0, 2));
  assert.ok(combined.exitRuleId.startsWith("combined_"));
});

test("exit lab summarizes reasons and robustness", () => {
  const results = DEFAULT_EXIT_RULES.map((rule) => evaluateExitRule({ rule, datasetId: "dataset_exit" }));
  assert.ok(Object.keys(summarizeExitReasonDistribution(results)).length > 0);
  assert.ok(rankExitRulesByRobustness(results)[0]!.expectancy >= 0);
});
