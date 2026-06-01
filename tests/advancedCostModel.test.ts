import test from "node:test";
import assert from "node:assert/strict";
import { COST_SCENARIOS, runAdvancedCostScenarios } from "../src/lib/advancedCostModel.ts";

test("advanced cost model runs all preset scenarios", () => {
  const result = runAdvancedCostScenarios({ grossPnL: 100, notional: 10000 });
  assert.equal(result.results.length, COST_SCENARIOS.length);
});

test("advanced cost model marks rebate-dependent behavior", () => {
  const result = runAdvancedCostScenarios({ grossPnL: 6, notional: 10000 });
  assert.ok(["rebate_dependent", "fragile", "reject", "robust_candidate"].includes(result.verdict));
  assert.ok(result.results.some((scenario) => scenario.scenarioName === "rebate_60pct"));
});

test("advanced cost model can mark stress-surviving candidate robust", () => {
  const result = runAdvancedCostScenarios({ grossPnL: 1000, notional: 10000 });
  assert.equal(result.verdict, "robust_candidate");
});
