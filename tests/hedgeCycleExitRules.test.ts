import test from "node:test";
import assert from "node:assert/strict";
import { combineExitDecisions, evaluateExposureExit, evaluateHedgeCycleExit, evaluateLegExit, evaluateMismatchExit } from "../src/lib/hedgeCycleExitRules.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

const config = { longLegStopLossPct: 0.01, longLegTakeProfitPct: 0.02, shortLegStopLossPct: 0.01, shortLegTakeProfitPct: 0.02, hedgeCycleNetStopLossPct: 0.01, hedgeCycleNetTakeProfitPct: 0.02, hedgeCycleMaxDrawdownStopPct: 0.05, hedgeCycleProfitLockPct: 0.01, maxNetExposurePct: 0.2, maxHedgeRatioDeviation: 0.2, hedgeRatioBreakStop: true, oneLegFailureStop: true, partialFillMismatchStop: true, mismatchTimeoutBars: 2, oneLegExitFailureStop: true, emergencyCloseBothLegsSimulated: true };

function cycle() {
  return createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 95, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 105, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } });
}

test("hedge cycle exit triggers leg stop", () => {
  assert.equal(evaluateLegExit(-0.02, 0.01, 0.03, "long").action, "close_cycle_simulated");
});

test("hedge cycle exit prioritizes cycle net stop", () => {
  assert.equal(evaluateHedgeCycleExit(cycle(), config).action, "block_cycle");
});

test("hedge cycle exit blocks exposure breach", () => {
  assert.equal(evaluateExposureExit({ ...cycle(), netExposurePct: 0.5 }, config).action, "block_cycle");
});

test("hedge cycle exit blocks mismatch timeout", () => {
  assert.equal(evaluateMismatchExit({ oneLegMissing: false, partialMismatch: false, mismatchBars: 3, oneLegExitFailed: false }, config).action, "block_cycle");
});

test("hedge cycle exit combines high priority block", () => {
  assert.equal(combineExitDecisions([{ action: "hold", reasons: [], priority: "low" }, { action: "block_cycle", reasons: ["x"], priority: "high" }]).action, "block_cycle");
});
