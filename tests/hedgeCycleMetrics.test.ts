import test from "node:test";
import assert from "node:assert/strict";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { computeHedgeCycleMetrics } from "../src/lib/hedgeCycleMetrics.ts";

function cycle(id: number, longExit: number, shortExit: number) {
  const base = createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: `h${id}`, long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: longExit, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: shortExit, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } });
  return { ...base, cycleId: `c${id}` };
}

test("hedge cycle metrics return insufficient data without closed cycles", () => {
  assert.equal(computeHedgeCycleMetrics([]).verdict, "insufficient_data");
});

test("hedge cycle metrics compute win rate", () => {
  const metrics = computeHedgeCycleMetrics([cycle(1, 101, 99), cycle(2, 99, 101)]);
  assert.equal(metrics.hedgeCycleWinRate, 0.5);
});

test("hedge cycle metrics compute net profit factor", () => {
  assert.equal(computeHedgeCycleMetrics([cycle(1, 102, 99), cycle(2, 99, 101)]).hedgeCycleProfitFactorNet, 1.5);
});

test("hedge cycle metrics compute expectancy", () => {
  assert.ok(computeHedgeCycleMetrics([cycle(1, 102, 99), cycle(2, 99, 101)]).hedgeCycleExpectancyNet > 0);
});

test("hedge cycle metrics counts breakeven separately", () => {
  assert.equal(computeHedgeCycleMetrics([cycle(1, 100, 100)]).breakevenCycleCount, 1);
});
