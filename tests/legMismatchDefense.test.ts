import test from "node:test";
import assert from "node:assert/strict";
import { evaluateLegMismatchDefense } from "../src/lib/legMismatchDefense.ts";

test("leg mismatch defense passes no mismatch", () => {
  const result = evaluateLegMismatchDefense({ mismatchType: "none", mismatchBars: 0, estimatedMismatchCost: 0, expectedCycleEdge: 10 });
  assert.equal(result.verdict, "pass");
});

test("leg mismatch defense blocks one leg missing", () => {
  const result = evaluateLegMismatchDefense({ mismatchType: "missing_short", mismatchBars: 1, estimatedMismatchCost: 1, expectedCycleEdge: 10, oneLegMissing: true });
  assert.equal(result.verdict, "blocked");
});

test("leg mismatch defense closes both after timeout", () => {
  const result = evaluateLegMismatchDefense({ mismatchType: "short_delay", mismatchBars: 5, estimatedMismatchCost: 1, expectedCycleEdge: 10 });
  assert.equal(result.defenseAction, "close_both_simulated");
});

test("leg mismatch defense warns on high mismatch cost", () => {
  const result = evaluateLegMismatchDefense({ mismatchType: "partial_mismatch", mismatchBars: 1, estimatedMismatchCost: 10, expectedCycleEdge: 5 });
  assert.equal(result.verdict, "warning");
});

test("leg mismatch defense blocks hedge break", () => {
  const result = evaluateLegMismatchDefense({ mismatchType: "hedge_break", mismatchBars: 1, estimatedMismatchCost: 1, expectedCycleEdge: 10 });
  assert.equal(result.severity, "critical");
});
