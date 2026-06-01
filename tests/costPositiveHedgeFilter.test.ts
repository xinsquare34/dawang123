import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCostPositiveHedge } from "../src/lib/costPositiveHedgeFilter.ts";

test("cost positive filter passes no rebate edge", () => {
  const result = evaluateCostPositiveHedge({ expectedCycleMovePct: 0.01, totalFeePct: 0.001, expectedSlippagePct: 0.0005 });
  assert.equal(result.verdict, "pass");
});

test("cost positive filter marks rebate dependency", () => {
  const result = evaluateCostPositiveHedge({ expectedCycleMovePct: 0.0008, totalFeePct: 0.001, expectedSlippagePct: 0.0001, rebateRate: 0.6 });
  assert.equal(result.verdict, "rebate_dependent");
});

test("cost positive filter blocks weak edge", () => {
  const result = evaluateCostPositiveHedge({ expectedCycleMovePct: 0.0001, totalFeePct: 0.001, expectedSlippagePct: 0.0003 });
  assert.equal(result.verdict, "blocked");
});

test("cost positive filter computes no rebate cost", () => {
  const result = evaluateCostPositiveHedge({ expectedCycleMovePct: 0.01, totalFeePct: 0.001, expectedSlippagePct: 0.0002, expectedFundingPct: 0.0001, executionMismatchBufferPct: 0.0001 });
  assert.equal(Number(result.noRebateCostPct.toFixed(6)), 0.0014);
});

test("cost positive filter exposes pass flags", () => {
  const result = evaluateCostPositiveHedge({ expectedCycleMovePct: 0.01, totalFeePct: 0.001, expectedSlippagePct: 0.0002 });
  assert.equal(result.passWithoutRebate, true);
  assert.equal(result.passWithRebate, true);
});
