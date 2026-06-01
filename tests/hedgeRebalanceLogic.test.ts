import test from "node:test";
import assert from "node:assert/strict";
import { evaluateHedgeRebalance } from "../src/lib/hedgeRebalanceLogic.ts";

test("rebalance logic does nothing when balanced", () => {
  const result = evaluateHedgeRebalance({ currentHedgeRatio: 1, currentNetExposurePct: 0.02, estimatedRebalanceCost: 1, expectedRemainingEdge: 10 });
  assert.equal(result.rebalanceAction, "none");
});

test("rebalance logic adds protection when ratio low", () => {
  const result = evaluateHedgeRebalance({ currentHedgeRatio: 0.82, currentNetExposurePct: 0.12, estimatedRebalanceCost: 1, expectedRemainingEdge: 10 });
  assert.equal(result.rebalanceAction, "add_protection_leg");
});

test("rebalance logic blocks extreme net exposure", () => {
  const result = evaluateHedgeRebalance({ currentHedgeRatio: 1, currentNetExposurePct: 0.4, estimatedRebalanceCost: 1, expectedRemainingEdge: 10 });
  assert.equal(result.verdict, "blocked");
});

test("rebalance logic observes when cost too high", () => {
  const result = evaluateHedgeRebalance({ currentHedgeRatio: 0.82, currentNetExposurePct: 0.12, estimatedRebalanceCost: 10, expectedRemainingEdge: 5 });
  assert.equal(result.verdict, "observe_only");
});

test("rebalance logic reports drift reason", () => {
  const result = evaluateHedgeRebalance({ currentHedgeRatio: 1.2, currentNetExposurePct: 0.21, estimatedRebalanceCost: 1, expectedRemainingEdge: 10 });
  assert.ok(result.reasons.includes("hedge_ratio_or_net_exposure_drift"));
});
