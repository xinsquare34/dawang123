import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNoRebateEdgeExpansion } from "../src/lib/noRebateEdgeExpansionGate.ts";

test("no-rebate edge expansion passes wide edge", () => {
  assert.equal(evaluateNoRebateEdgeExpansion({ expectedGrossEdgePct: 0.006, expectedNoRebateCostPct: 0.001 }).verdict, "pass");
});

test("no-rebate edge expansion small size band", () => {
  assert.equal(evaluateNoRebateEdgeExpansion({ expectedGrossEdgePct: 0.0035, expectedNoRebateCostPct: 0.001 }).verdict, "small_size_only");
});

test("no-rebate edge expansion observe band", () => {
  assert.equal(evaluateNoRebateEdgeExpansion({ expectedGrossEdgePct: 0.0025, expectedNoRebateCostPct: 0.001 }).verdict, "observe_only");
});

test("no-rebate edge expansion blocks weak edge", () => {
  assert.equal(evaluateNoRebateEdgeExpansion({ expectedGrossEdgePct: 0.001, expectedNoRebateCostPct: 0.001 }).verdict, "blocked");
});

test("no-rebate edge expansion reports ratio", () => {
  assert.ok(evaluateNoRebateEdgeExpansion({ expectedGrossEdgePct: 0.006, expectedNoRebateCostPct: 0.001 }).noRebateEdgeRatio > 1);
});
