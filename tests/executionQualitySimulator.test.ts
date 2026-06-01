import test from "node:test";
import assert from "node:assert/strict";
import { compareExecutionScenarios, computeExecutionFragilityScore, findBreakEvenLatencyBars, findBreakEvenSlippage, simulateExecutionScenarios } from "../src/lib/executionQualitySimulator.ts";

test("execution simulator runs default scenarios", () => {
  const results = simulateExecutionScenarios({ grossPnL: 100, notional: 10000 });
  assert.ok(results.length >= 7);
  assert.ok(results.every((result) => Number.isFinite(result.netPnLAfterExecution)));
});

test("execution simulator identifies fragile scenarios", () => {
  const results = simulateExecutionScenarios({ grossPnL: 5, notional: 10000 });
  assert.ok(computeExecutionFragilityScore(results) > 0);
});

test("execution scenario comparison rejects optimistic-only profit", () => {
  const results = simulateExecutionScenarios({ grossPnL: 1, notional: 10000, feeRate: 0 });
  assert.equal(compareExecutionScenarios(results).onlyOptimisticProfitable, true);
});

test("execution simulator computes break-even slippage", () => {
  assert.equal(findBreakEvenSlippage({ grossPnL: 10, notional: 1000 }), 0.01);
});

test("execution simulator computes break-even latency bars", () => {
  assert.equal(findBreakEvenLatencyBars({ grossPnL: 10, notional: 1000, barReturnVolatility: 0.001 }), 10);
});
