import test from "node:test";
import assert from "node:assert/strict";
import { evaluateMinimumEdge } from "../src/lib/minimumEdgeGate.ts";

test("minimum edge passes at 2x cost", () => {
  assert.equal(evaluateMinimumEdge({ expectedCycleMovePct: 0.004, estimatedTotalCostPct: 0.0015, mismatchBufferPct: 0.0002 }).verdict, "pass");
});

test("minimum edge allows small size in middle band", () => {
  assert.equal(evaluateMinimumEdge({ expectedCycleMovePct: 0.0028, estimatedTotalCostPct: 0.0015 }).verdict, "small_size_only");
});

test("minimum edge observes weak but nontrivial edge", () => {
  assert.equal(evaluateMinimumEdge({ expectedCycleMovePct: 0.0023, estimatedTotalCostPct: 0.0015 }).verdict, "observe_only");
});

test("minimum edge blocks below 1.2x", () => {
  assert.equal(evaluateMinimumEdge({ expectedCycleMovePct: 0.001, estimatedTotalCostPct: 0.0015 }).verdict, "blocked");
});

test("minimum edge exposes edge to cost ratio", () => {
  const report = evaluateMinimumEdge({ expectedCycleMovePct: 0.003, estimatedTotalCostPct: 0.001 });
  assert.ok(report.edgeToCostRatio > 2);
});
