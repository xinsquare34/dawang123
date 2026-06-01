import test from "node:test";
import assert from "node:assert/strict";
import { runDualLegExecutionSimulations, simulateDualLegExecutionScenario, summarizeDualLegExecutionSimulations } from "../src/lib/dualLegExecutionSimulator.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

function cycle() {
  return createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } });
}

test("dual leg execution simulator blocks one side failed", () => {
  assert.equal(simulateDualLegExecutionScenario(cycle(), "long_filled_short_failed").verdict, "blocked");
});

test("dual leg execution simulator passes one bar delay with cost", () => {
  const result = simulateDualLegExecutionScenario(cycle(), "long_delay_1bar");
  assert.equal(result.verdict, "pass");
  assert.ok(result.executionMismatchCost > 0);
});

test("dual leg execution simulator runs all scenarios", () => {
  assert.equal(runDualLegExecutionSimulations(cycle()).length, 10);
});

test("dual leg execution simulator summary reports blocked count", () => {
  assert.ok(summarizeDualLegExecutionSimulations(runDualLegExecutionSimulations(cycle())).blocked > 0);
});

test("dual leg execution simulator blocks missing leg", () => {
  assert.equal(simulateDualLegExecutionScenario({ ...cycle(), shortLeg: null }, "short_delay_1bar").verdict, "blocked");
});
