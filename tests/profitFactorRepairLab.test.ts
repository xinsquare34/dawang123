import test from "node:test";
import assert from "node:assert/strict";
import { createHedgeCycle, createHedgeLeg } from "../src/lib/hedgeCycle.ts";
import { runProfitFactorRepairLab } from "../src/lib/profitFactorRepairLab.ts";

function cycle(id: string, net: number) {
  const entry = 100;
  const exit = entry + net;
  const longLeg = createHedgeLeg({ legId: `${id}_l`, accountId: "a", side: "long", entryTime: 1, exitTime: 2, entryPrice: entry, exitPrice: exit, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "test" });
  const shortLeg = createHedgeLeg({ legId: `${id}_s`, accountId: "b", side: "short", entryTime: 1, exitTime: 2, entryPrice: entry, exitPrice: entry, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "test" });
  return createHedgeCycle({ cycleId: id, symbol: "BTCUSDT", timeframe: "15m", openTime: 1, closeTime: 2, strategyVersionId: "x", hedgeIntentId: "i", longLeg, shortLeg });
}

test("profit factor lab passes strong PF", () => {
  assert.equal(runProfitFactorRepairLab([cycle("a", 2), cycle("b", -1)]).verdict, "pass");
});

test("profit factor lab rejects PF below one", () => {
  assert.equal(runProfitFactorRepairLab([cycle("a", 1), cycle("b", -2)]).verdict, "reject");
});

test("profit factor lab warns near target", () => {
  assert.equal(runProfitFactorRepairLab([cycle("a", 1.1), cycle("b", -1)]).verdict, "warning");
});

test("profit factor lab reports insufficient data", () => {
  assert.equal(runProfitFactorRepairLab([]).verdict, "insufficient_data");
});

test("profit factor lab recommends loss tightening", () => {
  assert.equal(runProfitFactorRepairLab([cycle("a", 1), cycle("b", -2)]).recommendations.includes("tighten_loss_tail_cut"), true);
});
