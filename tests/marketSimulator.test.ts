import test from "node:test";
import assert from "node:assert/strict";
import { assertNoVirtualSelfTrade, createPosition, exitReason, updateTrailing } from "../src/lib/marketSimulator.ts";

test("virtual accounts cannot self trade or cross-match each other", () => {
  assert.throws(() => assertNoVirtualSelfTrade("account_a", "account_a"), /self trading is forbidden/);
  assert.throws(() => assertNoVirtualSelfTrade("account_a", "account_b"), /cross-account matching is forbidden/);
});

test("stoploss, takeprofit, trailing stop, and time stop are detected", () => {
  const position = createPosition({
    id: "p1",
    side: "long",
    entryPrice: 100,
    quantity: 1,
    entryBar: 0,
    stopLossPct: 0.01,
    takeProfitPct: 0.02,
    trailingStartPct: 0.01,
    trailingCallbackPct: 0.004
  });
  assert.equal(exitReason(position, { timestamp: 1, open: 100, high: 100.5, low: 98.9, close: 99, volume: 1 }, 1, 12), "stoploss_or_trailing_stop");
  assert.equal(exitReason(position, { timestamp: 1, open: 100, high: 102.1, low: 99.5, close: 102, volume: 1 }, 1, 12), "takeprofit");
  const trailed = updateTrailing(position, { timestamp: 1, open: 100, high: 103, low: 100, close: 102, volume: 1 });
  assert.ok(trailed.stopLossPrice > position.stopLossPrice);
  assert.equal(exitReason(position, { timestamp: 13, open: 100, high: 100.5, low: 99.5, close: 100, volume: 1 }, 13, 12), "time_stop");
});
