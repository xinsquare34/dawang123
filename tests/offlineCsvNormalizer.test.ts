import test from "node:test";
import assert from "node:assert/strict";
import { buildColumnMapping, normalizeOfflineCsv, previewNormalizedOhlcvRows } from "../src/lib/offlineCsvNormalizer.ts";

test("offline CSV normalizer accepts canonical OHLCV columns", () => {
  const csv = "timestamp,open,high,low,close,volume\n1700000000000,1,2,0.5,1.5,100\n";
  const preview = previewNormalizedOhlcvRows(csv);
  assert.equal(preview.verdict, "ready_to_normalize");
  assert.equal(preview.detectedSchema, "generic_ohlcv");
  assert.equal(preview.normalizedPreviewRows[0]?.close, 1.5);
});

test("offline CSV normalizer maps Binance-style aliases", () => {
  const csv = "openTime,o,h,l,c,v,quoteAssetVolume,numberOfTrades\n1700000000000,1,2,0.5,1.5,100,150,7\n";
  const preview = previewNormalizedOhlcvRows(csv);
  assert.equal(preview.verdict, "ready_to_normalize");
  assert.equal(preview.detectedSchema, "alias_ohlcv");
  assert.equal(preview.columnMapping.timestamp, "openTime");
  assert.equal(preview.optionalFieldsDetected.includes("quoteVolume"), true);
});

test("offline CSV normalizer maps date and volume aliases", () => {
  const csv = "date,open,high,low,close,vol\n2024-01-01T00:00:00Z,1,2,0.5,1.5,100\n";
  const preview = previewNormalizedOhlcvRows(csv);
  assert.equal(preview.timestampFormat, "iso8601");
  assert.equal(preview.verdict, "ready_to_normalize");
  assert.equal(preview.normalizedPreviewRows[0]?.timestamp, Date.parse("2024-01-01T00:00:00Z"));
});

test("offline CSV normalizer blocks missing required fields", () => {
  const csv = "timestamp,open,high,low,volume\n1700000000000,1,2,0.5,100\n";
  const preview = previewNormalizedOhlcvRows(csv);
  assert.equal(preview.verdict, "blocked");
  assert.ok(preview.missingRequiredFields.includes("close"));
});

test("offline CSV normalizer blocks invalid OHLC geometry", () => {
  const csv = "timestamp,open,high,low,close,volume\n1700000000000,1,0.8,0.5,1.5,100\n";
  const preview = previewNormalizedOhlcvRows(csv);
  assert.equal(preview.verdict, "blocked");
  assert.ok(preview.blockingReasons.includes("invalid_ohlc_high"));
});

test("offline CSV normalizer blocks unparseable timestamps", () => {
  const csv = "timestamp,open,high,low,close,volume\nnot-a-time,1,2,0.5,1.5,100\n";
  const preview = previewNormalizedOhlcvRows(csv);
  assert.equal(preview.verdict, "blocked");
  assert.ok(preview.blockingReasons.includes("timestamp_unparseable"));
});

test("normalizeOfflineCsv writes canonical columns", () => {
  const csv = "openTime,o,h,l,c,v\n1700000000000,1,2,0.5,1.5,100\n";
  const mapping = buildColumnMapping(["openTime", "o", "h", "l", "c", "v"]);
  const normalized = normalizeOfflineCsv(csv, mapping);
  assert.match(normalized.split("\n")[0] ?? "", /^timestamp,open,high,low,close,volume$/);
  assert.match(normalized, /1700000000000,1,2,0.5,1.5,100/);
});
