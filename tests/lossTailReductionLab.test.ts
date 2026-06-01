import test from "node:test";
import assert from "node:assert/strict";
import { createHedgeCycle, createHedgeLeg } from "../src/lib/hedgeCycle.ts";
import { runLossTailReductionLab } from "../src/lib/lossTailReductionLab.ts";

function cycle(id: string, net: number) {
  const entry = 100;
  const longLeg = createHedgeLeg({ legId: `${id}_l`, accountId: "a", side: "long", entryTime: 1, exitTime: 2, entryPrice: entry, exitPrice: entry + net, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "test" });
  const shortLeg = createHedgeLeg({ legId: `${id}_s`, accountId: "b", side: "short", entryTime: 1, exitTime: 2, entryPrice: entry, exitPrice: entry, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "test" });
  return createHedgeCycle({ cycleId: id, symbol: "ETHUSDT", timeframe: "15m", openTime: 1, closeTime: 2, strategyVersionId: "x", hedgeIntentId: "i", longLeg, shortLeg });
}

test("loss tail lab passes no losses", () => {
  assert.equal(runLossTailReductionLab([cycle("a", 1)]).verdict, "pass");
});

test("loss tail lab detects tail losses", () => {
  const report = runLossTailReductionLab([cycle("a", -1), cycle("b", -1), cycle("c", -10)]);
  assert.ok(report.tailLossCount > 0);
});

test("loss tail lab reports insufficient data", () => {
  assert.equal(runLossTailReductionLab([]).verdict, "insufficient_data");
});

test("loss tail lab recommends exit rules", () => {
  const report = runLossTailReductionLab([cycle("a", -1), cycle("b", -1), cycle("c", -10)]);
  assert.ok(report.recommendedExitRules.length > 0);
});

test("loss tail lab exposes worst loss", () => {
  assert.equal(runLossTailReductionLab([cycle("a", -3), cycle("b", -1)]).worstLoss, -3);
});
