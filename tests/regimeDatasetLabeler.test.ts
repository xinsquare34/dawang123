import test from "node:test";
import assert from "node:assert/strict";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { labelRegimeSegments } from "../src/lib/regimeDatasetLabeler.ts";

test("regime labeler creates multiple fixed-window segments", () => {
  const rows = loadDatasetBars("trend_up_5m");
  const report = labelRegimeSegments({ datasetId: "trend_up_5m", rows, windowSize: 120, stepSize: 60 });
  assert.ok(report.segments.length > 1);
  assert.ok(Object.keys(report.regimeDistribution).length >= 1);
});

test("regime labeler segment includes institutional feature set", () => {
  const rows = loadDatasetBars("high_volatility_5m");
  const report = labelRegimeSegments({ datasetId: "high_volatility_5m", rows, windowSize: 120, stepSize: 60 });
  const features = report.segments[0]?.features;
  assert.ok(features);
  assert.ok("realizedVolatility" in features);
  assert.ok("breakoutFailureCount" in features);
});

test("regime labeler warns when diversity is insufficient", () => {
  const rows = loadDatasetBars("trend_up_5m").slice(0, 130);
  const report = labelRegimeSegments({ datasetId: "small_trend", rows, windowSize: 120, stepSize: 120 });
  assert.ok(report.warnings.includes("insufficient_regime_diversity"));
});
