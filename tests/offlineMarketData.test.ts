import test from "node:test";
import assert from "node:assert/strict";
import { importOfflineMarketData } from "../src/lib/offlineMarketData.ts";

test("offline adapter imports generic OHLCV with manual symbol and timeframe", () => {
  const csv = ["timestamp,open,high,low,close,volume", "1,10,11,9,10.5,100", "2,10.5,11,10,10.8,120"].join("\n");
  const result = importOfflineMarketData(csv, { filename: "generic.csv", symbol: "LOCAL-SYM", timeframe: "5m", sourceLabel: "user_offline" });
  assert.equal(result.schemaType, "generic_ohlcv");
  assert.equal(result.symbol, "LOCAL-SYM");
  assert.equal(result.timeframe, "5m");
});

test("offline adapter imports extended OHLCV fields", () => {
  const csv = ["timestamp,open,high,low,close,volume,quoteVolume,trades", "1,10,11,9,10.5,100,1050,20", "2,10.5,11,10,10.8,120,1296,21"].join("\n");
  const result = importOfflineMarketData(csv, { filename: "extended.csv", sourceLabel: "user_offline" });
  assert.equal(result.schemaType, "extended_ohlcv");
  assert.equal(result.hasExtendedFields, true);
});

test("offline adapter rejects missing required fields", () => {
  const result = importOfflineMarketData("timestamp,open,high,low,close\n1,1,1,1,1\n", { sourceLabel: "user_offline" });
  assert.equal(result.verdict, "reject");
  assert.ok(result.warnings.some((warning) => warning.includes("Missing required field")));
});

test("offline adapter reports invalid timestamp", () => {
  const result = importOfflineMarketData("timestamp,open,high,low,close,volume\nbad,1,1,1,1,1\n", { sourceLabel: "user_offline" });
  assert.equal(result.verdict, "reject");
  assert.ok(result.warnings.some((warning) => warning.includes("Invalid timestamp")));
});

test("offline adapter marks small samples as too small for validation", () => {
  const csv = ["timestamp,open,high,low,close,volume", "1,10,11,9,10.5,100", "2,10.5,11,10,10.8,120"].join("\n");
  const result = importOfflineMarketData(csv, { sourceLabel: "user_offline" });
  assert.equal(result.verdict, "sample_too_small_for_short_term_validation");
});
