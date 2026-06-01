import test from "node:test";
import assert from "node:assert/strict";
import { auditTimeSeriesIntegrity, detectTimestampUnit, inferTimeframeInterval, normalizeTimestampToMs } from "../src/lib/timeSeriesIntegrity.ts";

test("time series integrity infers 5m interval", () => {
  assert.equal(inferTimeframeInterval("5m"), 300000);
  assert.equal(inferTimeframeInterval("1h"), 3600000);
});

test("time series integrity detects timestamp units", () => {
  assert.equal(detectTimestampUnit(1700000000), "seconds");
  assert.equal(detectTimestampUnit(1700000000000), "milliseconds");
  assert.equal(detectTimestampUnit(1700000000000000), "microseconds");
  assert.equal(detectTimestampUnit("2024-01-01T00:00:00Z"), "iso8601");
});

test("time series integrity normalizes timestamps to UTC milliseconds", () => {
  assert.equal(normalizeTimestampToMs(1700000000), 1700000000000);
  assert.equal(normalizeTimestampToMs(1700000000000000), 1700000000000);
});

test("time series integrity passes clean 5m series", () => {
  const rows = [0, 1, 2, 3].map((index) => ({ timestamp: 1700000000000 + index * 300000 }));
  const report = auditTimeSeriesIntegrity(rows, "5m");
  assert.equal(report.verdict, "pass");
  assert.equal(report.gapCount, 0);
});

test("time series integrity warns on gaps and duplicates", () => {
  const rows = [
    { timestamp: 1700000000000 },
    { timestamp: 1700000300000 },
    { timestamp: 1700000300000 },
    { timestamp: 1700001200000 }
  ];
  const report = auditTimeSeriesIntegrity(rows, "5m");
  assert.equal(report.verdict, "warning");
  assert.equal(report.duplicateTimestampCount, 1);
  assert.equal(report.gapCount, 1);
});

test("time series integrity rejects out-of-order timestamps", () => {
  const rows = [
    { timestamp: 1700000300000 },
    { timestamp: 1700000000000 }
  ];
  const report = auditTimeSeriesIntegrity(rows, "5m");
  assert.equal(report.verdict, "reject");
  assert.equal(report.outOfOrderCount, 1);
});
