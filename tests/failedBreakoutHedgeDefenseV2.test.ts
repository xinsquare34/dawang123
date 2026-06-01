import test from "node:test";
import assert from "node:assert/strict";
import { blockUnsafeFailedBreakout, scoreFailedBreakoutRisk } from "../src/lib/failedBreakoutHedgeDefenseV2.ts";

test("failed breakout defense allows clean retest", () => {
  const score = scoreFailedBreakoutRisk({ wickRatio: 0.1, closeBackInsideRange: false, volumeContinuationRatio: 1.2, retestHeld: true, atrSpikeRatio: 1, spreadProxyPct: 0.0002, crossSymbolConfirmed: true, hedgeMismatchRisk: "low" });
  assert.equal(score.verdict, "allow");
});

test("failed breakout defense waits for missing retest", () => {
  const score = scoreFailedBreakoutRisk({ wickRatio: 0.2, closeBackInsideRange: true, volumeContinuationRatio: 1.1, retestHeld: false, atrSpikeRatio: 1, spreadProxyPct: 0.0002, crossSymbolConfirmed: true, hedgeMismatchRisk: "low" });
  assert.equal(score.verdict, "wait_retest");
});

test("failed breakout defense blocks high wick rejection", () => {
  const score = scoreFailedBreakoutRisk({ wickRatio: 1, closeBackInsideRange: true, volumeContinuationRatio: 0.4, retestHeld: false, atrSpikeRatio: 2, spreadProxyPct: 0.002, crossSymbolConfirmed: false, hedgeMismatchRisk: "high" });
  assert.equal(score.verdict, "blocked");
});

test("failed breakout defense can classify protection only", () => {
  const score = scoreFailedBreakoutRisk({ wickRatio: 0.6, closeBackInsideRange: false, volumeContinuationRatio: 0.8, retestHeld: true, atrSpikeRatio: 1.4, spreadProxyPct: 0.0004, crossSymbolConfirmed: true, hedgeMismatchRisk: "medium" });
  assert.ok(["protection_only", "reduce_trend_leg", "wait_retest"].includes(score.verdict));
});

test("failed breakout unsafe helper blocks blocked verdict", () => {
  const score = scoreFailedBreakoutRisk({ wickRatio: 1, closeBackInsideRange: true, volumeContinuationRatio: 0.4, retestHeld: false, atrSpikeRatio: 2, spreadProxyPct: 0.002, crossSymbolConfirmed: false, hedgeMismatchRisk: "high" });
  assert.equal(blockUnsafeFailedBreakout(score), true);
});
