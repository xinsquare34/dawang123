import test from "node:test";
import assert from "node:assert/strict";
import { calculateHedgeCyclePnl, calculateLegPnl, createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

test("dual account pnl calculates profitable long leg", () => {
  assert.equal(calculateLegPnl({ side: "long", entryPrice: 100, exitPrice: 105, quantity: 2, feePaid: 1, rebateReceived: 0.5, slippageCost: 0.25, fundingCost: 0 }).grossPnl, 10);
});

test("dual account pnl calculates profitable short leg", () => {
  assert.equal(calculateLegPnl({ side: "short", entryPrice: 100, exitPrice: 95, quantity: 2, feePaid: 1, rebateReceived: 0.5, slippageCost: 0.25, fundingCost: 0 }).grossPnl, 10);
});

test("dual account pnl subtracts execution mismatch from cycle net", () => {
  const cycle = createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, executionMismatchCost: 0.5 });
  assert.equal(calculateHedgeCyclePnl({ longLeg: cycle.longLeg, shortLeg: cycle.shortLeg, executionMismatchCost: 0.5 }).hedgeCycleNetPnl, 1.5);
});

test("dual account pnl computes no rebate and with rebate totals", () => {
  const cycle = createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 1, rebateReceived: 0.6, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 1, rebateReceived: 0.6, slippageCost: 0, fundingCost: 0 } });
  assert.equal(cycle.hedgeCycleNetWithRebate - cycle.hedgeCycleNetWithoutRebate, 1.2);
});

test("dual account pnl invalidates zero quantity", () => {
  assert.equal(calculateLegPnl({ side: "long", entryPrice: 100, exitPrice: 101, quantity: 0, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }).valid, false);
});
