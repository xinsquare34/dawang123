import test from "node:test";
import assert from "node:assert/strict";
import { evaluateHedgeCycleExposure, evaluateHedgeExposure } from "../src/lib/hedgeExposureRisk.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

test("hedge exposure risk marks balanced hedge ratio", () => {
  assert.equal(evaluateHedgeExposure({ longNotional: 100, shortNotional: 100 }).exposureVerdict, "balanced");
});

test("hedge exposure risk warns moderate imbalance", () => {
  assert.equal(evaluateHedgeExposure({ longNotional: 100, shortNotional: 70 }).exposureVerdict, "warning");
});

test("hedge exposure risk blocks severe hedge ratio breach", () => {
  assert.equal(evaluateHedgeExposure({ longNotional: 100, shortNotional: 40 }).exposureVerdict, "blocked");
});

test("hedge exposure risk blocks one missing leg", () => {
  assert.equal(evaluateHedgeExposure({ longNotional: 100, shortNotional: 0, oneLegMissing: true }).exposureVerdict, "blocked");
});

test("hedge exposure risk reads hedge cycle notionals", () => {
  const cycle = createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } });
  assert.equal(evaluateHedgeCycleExposure(cycle).hedgeRatio, 1);
});
