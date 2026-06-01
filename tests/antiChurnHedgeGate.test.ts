import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAntiChurnHedgeGate } from "../src/lib/antiChurnHedgeGate.ts";

test("anti churn passes cooldown and edge density", () => {
  assert.equal(evaluateAntiChurnHedgeGate({ barsSinceLastCycle: 40, expectedNetEdgePct: 0.004, expectedTurnoverPct: 2 }).verdict, "pass");
});

test("anti churn observes cooldown violation", () => {
  assert.equal(evaluateAntiChurnHedgeGate({ barsSinceLastCycle: 5, expectedNetEdgePct: 0.004, expectedTurnoverPct: 2 }).verdict, "observe_only");
});

test("anti churn blocks poor edge density", () => {
  assert.equal(evaluateAntiChurnHedgeGate({ barsSinceLastCycle: 40, expectedNetEdgePct: 0.0001, expectedTurnoverPct: 2 }).verdict, "blocked");
});

test("anti churn records turnover reason", () => {
  assert.equal(evaluateAntiChurnHedgeGate({ barsSinceLastCycle: 40, expectedNetEdgePct: 0.0001, expectedTurnoverPct: 2 }).reasons.includes("turnover_to_edge_too_high"), true);
});

test("anti churn computes ratio", () => {
  assert.ok(evaluateAntiChurnHedgeGate({ barsSinceLastCycle: 40, expectedNetEdgePct: 0.004, expectedTurnoverPct: 2 }).turnoverToExpectedEdge > 0);
});
