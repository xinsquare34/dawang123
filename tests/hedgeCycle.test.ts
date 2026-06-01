import test from "node:test";
import assert from "node:assert/strict";
import { bindLongShortLegs, createHedgeCycle, createHedgeLeg, summarizeHedgeCycle, validateHedgeCycle } from "../src/lib/hedgeCycle.ts";

function leg(side: "long" | "short", exitPrice = 102) {
  return createHedgeLeg({ legId: `${side}_1`, accountId: side === "long" ? "a" : "b", side, entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice, quantity: 1, feePaid: 0.1, rebateReceived: 0.06, slippageCost: 0.02, fundingCost: 0, status: "closed", exitReason: "test" });
}

test("hedge cycle requires paired long and short legs", () => {
  const cycle = createHedgeCycle({ cycleId: "c", symbol: "BTC", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "s", hedgeIntentId: "h", longLeg: leg("long"), shortLeg: null });
  assert.equal(validateHedgeCycle(cycle).verdict, "blocked");
});

test("hedge cycle computes combined net pnl", () => {
  const cycle = createHedgeCycle({ cycleId: "c", symbol: "BTC", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "s", hedgeIntentId: "h", longLeg: leg("long", 102), shortLeg: leg("short", 99) });
  assert.ok(cycle.hedgeCycleNetPnl > 0);
});

test("hedge cycle marks missing leg invalid", () => {
  const cycle = createHedgeCycle({ cycleId: "c", symbol: "BTC", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "s", hedgeIntentId: "h", longLeg: null, shortLeg: leg("short") });
  assert.equal(cycle.cycleVerdict, "invalid");
});

test("hedge cycle can bind legs by side", () => {
  const cycle = bindLongShortLegs({ cycleId: "c", symbol: "BTC", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "s", hedgeIntentId: "h", legs: [leg("short"), leg("long")] });
  assert.equal(cycle.longLeg?.side, "long");
  assert.equal(cycle.shortLeg?.side, "short");
});

test("hedge cycle summary uses cycle net not single leg", () => {
  const cycle = createHedgeCycle({ cycleId: "c", symbol: "BTC", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "s", hedgeIntentId: "h", longLeg: leg("long"), shortLeg: leg("short", 99) });
  assert.equal(summarizeHedgeCycle(cycle).diagnosticLegs, 2);
});
