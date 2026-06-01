import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SIZING_RULES, compareSizingRules, evaluateSizingRule } from "../src/lib/positionSizingLab.ts";

test("position sizing lab includes defaults", () => {
  assert.ok(DEFAULT_SIZING_RULES.length >= 6);
});

test("position sizing blocks panic regime", () => {
  const result = evaluateSizingRule({ rule: DEFAULT_SIZING_RULES.at(-1)!, currentRegime: "panic" });
  assert.equal(result.verdict, "blocked");
});

test("position sizing blocks losing streak cooldown", () => {
  const result = evaluateSizingRule({ rule: DEFAULT_SIZING_RULES[4]!, maxConsecutiveLosses: 3 });
  assert.equal(result.verdict, "blocked");
});

test("position sizing flags high rebate dependency", () => {
  const result = evaluateSizingRule({ rule: DEFAULT_SIZING_RULES.at(-1)!, rebateDependencyScore: 0.8 });
  assert.ok(result.riskBudgetBreaches.includes("rebate_dependency_high"));
});

test("position sizing comparison ranks safer rules", () => {
  const ranked = compareSizingRules(DEFAULT_SIZING_RULES.map((rule) => evaluateSizingRule({ rule })));
  assert.ok(ranked.length === DEFAULT_SIZING_RULES.length);
});
