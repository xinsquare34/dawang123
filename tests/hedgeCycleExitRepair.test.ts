import test from "node:test";
import assert from "node:assert/strict";
import { createHedgeCycle, createHedgeLeg } from "../src/lib/hedgeCycle.ts";
import { evaluateHedgeCycleExitRepair } from "../src/lib/hedgeCycleExitRepair.ts";

function cycle(exitPrice = 101, shortQty = 1) {
  const longLeg = createHedgeLeg({ legId: "l", accountId: "a", side: "long", entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice, quantity: 1, feePaid: 0.1, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "test" });
  const shortLeg = createHedgeLeg({ legId: "s", accountId: "b", side: "short", entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice, quantity: shortQty, feePaid: 0.1, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "test" });
  return createHedgeCycle({ cycleId: "c", symbol: "BTCUSDT", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "v", hedgeIntentId: "i", longLeg, shortLeg });
}

test("exit repair holds clean cycle", () => {
  assert.equal(evaluateHedgeCycleExitRepair({ cycle: cycle(101, 0.99), failedBreakoutRiskScore: 5 }).action, "hold");
});

test("exit repair reduces trend leg on failed breakout", () => {
  assert.equal(evaluateHedgeCycleExitRepair({ cycle: cycle(), failedBreakoutRiskScore: 60 }).action, "reduce_trend_leg_simulated");
});

test("exit repair closes on exposure breach", () => {
  assert.equal(evaluateHedgeCycleExitRepair({ cycle: cycle(101, 0.3), failedBreakoutRiskScore: 5 }).action, "close_both_simulated");
});

test("exit repair closes on mismatch timeout", () => {
  assert.equal(evaluateHedgeCycleExitRepair({ cycle: cycle(), failedBreakoutRiskScore: 5, mismatchBars: 5, maxMismatchBars: 2 }).action, "close_both_simulated");
});

test("exit repair records reasons", () => {
  const result = evaluateHedgeCycleExitRepair({ cycle: cycle(95), failedBreakoutRiskScore: 5, maxLossPct: 0.0001 });
  assert.ok(result.reasons.includes("hedge_cycle_net_loss_cut"));
});
