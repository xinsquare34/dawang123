import test from "node:test";
import assert from "node:assert/strict";
import { requiredRowsForTimeframe, validateRealOfflineDataContract } from "../src/lib/realOfflineDataContract.ts";

const requiredHeaders = ["timestamp", "open", "high", "low", "close", "volume"];

test("valid user offline OHLCV contract passes with provenance", () => {
  const result = validateRealOfflineDataContract({
    headers: requiredHeaders,
    rowCount: 5000,
    timeframe: "5m",
    sourceLabel: "user_offline_export",
    schema: "GENERIC_OHLCV",
    hasExchangeOrSourceInfo: true
  });
  assert.equal(result.verdict, "pass");
  assert.equal(result.canPromoteToPaperCandidate, true);
});

test("missing source label requires provenance", () => {
  const result = validateRealOfflineDataContract({
    headers: requiredHeaders,
    rowCount: 5000,
    timeframe: "5m",
    schema: "GENERIC_OHLCV",
    hasExchangeOrSourceInfo: true
  });
  assert.equal(result.verdict, "needs_provenance");
  assert.ok(result.warnings.includes("source_label_required"));
});

test("short 1m history is rejected as insufficient for validation", () => {
  const result = validateRealOfflineDataContract({
    headers: requiredHeaders,
    rowCount: 9999,
    timeframe: "1m",
    sourceLabel: "user_file",
    schema: "BINANCE_KLINE_EXPORT",
    hasExchangeOrSourceInfo: true
  });
  assert.equal(result.requiredRows, 10000);
  assert.equal(result.verdict, "insufficient_history");
});

test("missing required fields are reported before other verdicts", () => {
  const result = validateRealOfflineDataContract({
    headers: ["timestamp", "open", "high", "low", "volume"],
    rowCount: 10000,
    timeframe: "1m",
    sourceLabel: "user_file",
    schema: "GENERIC_OHLCV",
    hasExchangeOrSourceInfo: true
  });
  assert.equal(result.verdict, "missing_required_fields");
  assert.deepEqual(result.missingFields, ["close"]);
});

test("extended OHLCV fields are accepted as optional inputs", () => {
  const result = validateRealOfflineDataContract({
    headers: [...requiredHeaders, "quoteVolume", "trades", "takerBuyBaseVolume", "takerBuyQuoteVolume"],
    rowCount: 3000,
    timeframe: "15m",
    sourceLabel: "manual_exchange_export",
    schema: "EXCHANGE_EXTENDED_OHLCV",
    hasExchangeOrSourceInfo: true
  });
  assert.equal(result.verdict, "pass");
});

test("orderbook placeholder cannot be used as OHLCV validation input", () => {
  const result = validateRealOfflineDataContract({
    headers: requiredHeaders,
    rowCount: 5000,
    timeframe: "5m",
    sourceLabel: "manual_export",
    schema: "ORDERBOOK_SNAPSHOT_PLACEHOLDER",
    hasExchangeOrSourceInfo: true
  });
  assert.equal(result.verdict, "unsupported_schema");
  assert.ok(result.warnings.includes("orderbook_placeholder_not_valid_for_ohlcv_backtest"));
});

test("timeframe minimum defaults to 2000 rows for unknown intervals", () => {
  assert.equal(requiredRowsForTimeframe("2h"), 2000);
});
