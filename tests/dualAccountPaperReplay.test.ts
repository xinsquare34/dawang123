import test from "node:test";
import assert from "node:assert/strict";
import { computeCombinedEquityCurve, initializeDualAccountReplay, recordHedgeCycle, runDualAccountReplayToEnd, stepDualAccountReplay } from "../src/lib/dualAccountPaperReplay.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

const rows = Array.from({ length: 6 }, (_, index) => ({ timestamp: index, open: 100 + index, high: 101 + index, low: 99 + index, close: 100 + index, volume: 1000, symbol: "BTC", timeframe: "5m" }));

test("dual account replay initializes two virtual account equities", () => {
  assert.equal(initializeDualAccountReplay({ initialVirtualBalance: 10 }).combinedEquity, 20);
});

test("dual account replay steps without future bars", () => {
  assert.equal(stepDualAccountReplay(initializeDualAccountReplay({}), rows, "d").visibleRowsCount, 2);
});

test("dual account replay records hedge cycles", () => {
  assert.ok(runDualAccountReplayToEnd({ rows, datasetVersionId: "d", maxCycles: 2 }).hedgeCycleJournal.length > 0);
});

test("dual account replay computes combined equity curve", () => {
  assert.deepEqual(computeCombinedEquityCurve([1, 2], [3, 4]), [4, 6]);
});

test("dual account replay can append a hedge cycle", () => {
  const replay = runDualAccountReplayToEnd({ rows, datasetVersionId: "d", maxCycles: 1 });
  const cycle = createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } });
  assert.equal(recordHedgeCycle(replay, cycle).hedgeCycleJournal.length, replay.hedgeCycleJournal.length + 1);
});
