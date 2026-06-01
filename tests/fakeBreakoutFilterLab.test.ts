import test from "node:test";
import assert from "node:assert/strict";
import { buildSyntheticBreakoutObservations, evaluateFakeBreakoutFilter } from "../src/lib/fakeBreakoutFilterLab.ts";

test("fake breakout filter evaluates observations", () => {
  const result = evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() });
  assert.equal(result.detectedBreakouts, 5);
});

test("fake breakout filter rejects weak breakouts", () => {
  const result = evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() });
  assert.ok(result.rejectedBreakouts > 0);
});

test("fake breakout filter estimates avoided loss", () => {
  const result = evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() });
  assert.ok(result.avoidedLossEstimate > 0);
});

test("fake breakout filter keeps some allowed breakouts", () => {
  const result = evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() });
  assert.ok(result.allowedBreakouts > 0);
});

test("fake breakout filter refuses bad filter", () => {
  const result = evaluateFakeBreakoutFilter({ observations: [{ id: "x", wickRatio: 0.8, volumeContinuation: false, closeBackInsideBars: 1, retestHeld: false, spreadProxy: 0.01, volatilitySpike: true, btcConfirmed: false, realizedOutcomePct: 0.02 }] });
  assert.equal(result.verdict, "observe_only");
});
