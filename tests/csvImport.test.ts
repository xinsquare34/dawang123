import test from "node:test";
import assert from "node:assert/strict";
import { importOhlcvCsvFromFile, parseOhlcvCsv } from "../src/lib/csvImport.ts";
import { validateOHLCVData } from "../src/lib/dataQuality.ts";

test("normal synthetic sample CSV imports with at least 300 OHLCV rows", () => {
  const result = importOhlcvCsvFromFile("data/sample_ohlcv.csv", "synthetic_sample_csv");
  const quality = validateOHLCVData(result.bars);
  assert.equal(result.issues.length, 0);
  assert.ok(result.bars.length >= 300);
  assert.equal(quality.verdict, "pass");
});

test("CSV import reports missing required fields", () => {
  const result = parseOhlcvCsv("timestamp,open,high,low,close\n1,1,1,1,1\n");
  assert.equal(result.bars.length, 0);
  assert.equal(result.issues[0]?.code, "missing_required_field");
});

test("CSV import and data quality catch duplicate timestamp, bad OHLC, zero volume, and gap", () => {
  const csv = [
    "timestamp,open,high,low,close,volume",
    "1000,10,11,9,10,100",
    "1000,10,9,11,10,0",
    "4000,10,11,9,10,100"
  ].join("\n");
  const result = parseOhlcvCsv(csv);
  const quality = validateOHLCVData(result.bars, 1000);
  assert.equal(result.issues.length, 0);
  assert.equal(quality.duplicateRows, 1);
  assert.equal(quality.abnormalPriceCount, 1);
  assert.equal(quality.zeroVolumeCount, 1);
  assert.equal(quality.timestampGapCount, 1);
});
