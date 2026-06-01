import test from "node:test";
import assert from "node:assert/strict";
import { requireBacktestableData, validateOHLCVData } from "../src/lib/dataQuality.ts";
import type { OHLCVBar } from "../src/lib/types.ts";

test("data quality detects duplicates, abnormal prices, zero volume, and gaps", () => {
  const bars: OHLCVBar[] = [
    { timestamp: 1, open: 100, high: 101, low: 99, close: 100, volume: 10 },
    { timestamp: 1, open: 100, high: 99, low: 101, close: 100, volume: 0 },
    { timestamp: 4, open: 100, high: 101, low: 99, close: 100, volume: 10 }
  ];
  const report = validateOHLCVData(bars, 1);
  assert.equal(report.duplicateRows, 1);
  assert.equal(report.abnormalPriceCount, 1);
  assert.equal(report.zeroVolumeCount, 1);
  assert.equal(report.timestampGapCount, 1);
  assert.equal(report.verdict, "reject");
  assert.equal(requireBacktestableData(report), "needs_more_data");
});
