import test from "node:test";
import assert from "node:assert/strict";
import { selectFifteenMinuteFirst } from "../src/lib/fifteenMinuteFirstHedgeSelector.ts";

test("15m selector marks BTC 15m primary", () => {
  assert.equal(selectFifteenMinuteFirst({ symbol: "BTCUSDT", timeframe: "15m", rowCount: 1000 }).verdict, "primary_allowed");
});

test("15m selector marks ETH 5m diagnostic only", () => {
  assert.equal(selectFifteenMinuteFirst({ symbol: "ETHUSDT", timeframe: "5m", rowCount: 1000 }).role, "diagnostic_5m");
});

test("15m selector blocks unsupported symbol", () => {
  assert.equal(selectFifteenMinuteFirst({ symbol: "SOLUSDT", timeframe: "15m", rowCount: 1000 }).verdict, "blocked");
});

test("15m selector warns low rows", () => {
  assert.equal(selectFifteenMinuteFirst({ symbol: "BTCUSDT", timeframe: "15m", rowCount: 100 }).reasons.includes("row_count_low"), true);
});

test("15m selector exposes slower primary step", () => {
  assert.ok(selectFifteenMinuteFirst({ symbol: "BTCUSDT", timeframe: "15m", rowCount: 1000 }).stepBars > 0);
});
