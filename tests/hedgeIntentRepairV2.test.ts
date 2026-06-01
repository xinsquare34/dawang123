import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCostPositiveHedge } from "../src/lib/costPositiveHedgeFilter.ts";
import { scoreFailedBreakoutRisk } from "../src/lib/failedBreakoutHedgeDefenseV2.ts";
import { generateRepairedHedgeIntent, validateRepairedHedgeIntent } from "../src/lib/hedgeIntentRepairV2.ts";

function safeInputs() {
  return {
    timestamp: 1,
    symbol: "BTCUSDT",
    timeframe: "5m",
    failedBreakoutRisk: scoreFailedBreakoutRisk({ wickRatio: 0.1, closeBackInsideRange: false, volumeContinuationRatio: 1.2, retestHeld: true, atrSpikeRatio: 1, spreadProxyPct: 0.0002, crossSymbolConfirmed: true, hedgeMismatchRisk: "low" }),
    costFilter: evaluateCostPositiveHedge({ expectedCycleMovePct: 0.01, totalFeePct: 0.001, expectedSlippagePct: 0.0002 }),
    targetHedgeRatio: 1,
    executionMismatchRisk: "low" as const,
    expectedCycleEdge: 0.01,
    expectedCombinedCost: 0.0012
  };
}

test("hedge intent repair opens balanced hedge for safe inputs", () => {
  const intent = generateRepairedHedgeIntent(safeInputs());
  assert.equal(intent.action, "open_balanced_hedge");
});

test("hedge intent repair blocks cost negative cycles", () => {
  const intent = generateRepairedHedgeIntent({ ...safeInputs(), costFilter: evaluateCostPositiveHedge({ expectedCycleMovePct: 0.0001, totalFeePct: 0.001, expectedSlippagePct: 0.0002 }) });
  assert.equal(intent.action, "block_cost_negative_cycle");
});

test("hedge intent repair blocks rebate dependent cycles", () => {
  const intent = generateRepairedHedgeIntent({ ...safeInputs(), costFilter: evaluateCostPositiveHedge({ expectedCycleMovePct: 0.0008, totalFeePct: 0.001, expectedSlippagePct: 0.0001 }) });
  assert.equal(intent.action, "block_rebate_dependent_cycle");
});

test("hedge intent repair waits on failed breakout block", () => {
  const failedBreakoutRisk = scoreFailedBreakoutRisk({ wickRatio: 1, closeBackInsideRange: true, volumeContinuationRatio: 0.4, retestHeld: false, atrSpikeRatio: 2, spreadProxyPct: 0.002, crossSymbolConfirmed: false, hedgeMismatchRisk: "high" });
  const intent = generateRepairedHedgeIntent({ ...safeInputs(), failedBreakoutRisk });
  assert.equal(intent.action, "wait_retest_before_open");
});

test("hedge intent validation blocks bad hedge ratio", () => {
  const intent = generateRepairedHedgeIntent({ ...safeInputs(), targetHedgeRatio: 1.4 });
  assert.equal(validateRepairedHedgeIntent(intent).verdict, "blocked");
});
