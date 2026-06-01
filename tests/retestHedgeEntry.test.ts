import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRetestHedgeEntry } from "../src/lib/retestHedgeEntry.ts";

test("retest entry enters balanced hedge after confirmed retest", () => {
  const decision = evaluateRetestHedgeEntry({ breakoutDetected: true, retestObserved: true, retestHeld: true, volumeContinuationRatio: 1.2, hedgeRatio: 1, expectedEdgePct: 0.004, costBufferPct: 0.001 });
  assert.equal(decision.decision, "enter_balanced_hedge");
});

test("retest entry waits without retest", () => {
  const decision = evaluateRetestHedgeEntry({ breakoutDetected: true, retestObserved: false, retestHeld: false, volumeContinuationRatio: 1.2, hedgeRatio: 1, expectedEdgePct: 0.004, costBufferPct: 0.001 });
  assert.equal(decision.decision, "wait");
});

test("retest entry observes when no breakout exists", () => {
  const decision = evaluateRetestHedgeEntry({ breakoutDetected: false, retestObserved: false, retestHeld: false, volumeContinuationRatio: 1, hedgeRatio: 1, expectedEdgePct: 0.004, costBufferPct: 0.001 });
  assert.equal(decision.decision, "observe_only");
});

test("retest entry blocks unsafe hedge ratio", () => {
  const decision = evaluateRetestHedgeEntry({ breakoutDetected: true, retestObserved: true, retestHeld: true, volumeContinuationRatio: 1.2, hedgeRatio: 1.6, expectedEdgePct: 0.004, costBufferPct: 0.001 });
  assert.equal(decision.decision, "blocked");
});

test("retest entry exposes edge after cost", () => {
  const decision = evaluateRetestHedgeEntry({ breakoutDetected: true, retestObserved: true, retestHeld: true, volumeContinuationRatio: 0.9, hedgeRatio: 1, expectedEdgePct: 0.004, costBufferPct: 0.001 });
  assert.equal(decision.expectedEdgeAfterCost, 0.003);
});
