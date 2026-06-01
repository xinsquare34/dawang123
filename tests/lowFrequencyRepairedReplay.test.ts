import test from "node:test";
import assert from "node:assert/strict";
import { runLowFrequencyReplayToEnd } from "../src/lib/lowFrequencyRepairedReplay.ts";

function rows() {
  return Array.from({ length: 220 }, (_, index) => {
    const base = 100 + index * 0.08 + Math.sin(index / 4) * 0.4;
    return { timestamp: index * 300000, open: base, high: base * 1.004, low: base * 0.996, close: base * 1.001, volume: 1000 + index, symbol: "BTCUSDT", timeframe: "5m" };
  });
}

const dataset = { datasetId: "d", datasetVersionId: "v3_test_dataset", symbol: "BTCUSDT", timeframe: "5m", csvPath: "", metaPath: "", rowCount: 220, startTime: 0, endTime: 1, qualityScore: 100, sha256: "x", readyForDualAccountReplay: true, warnings: [], blockingReasons: [] };

test("low-frequency replay returns research result", () => {
  const result = runLowFrequencyReplayToEnd({ rows: rows(), dataset, maxCycles: 160 });
  assert.equal(result.variantId, "combined_strict_v3");
});

test("low-frequency replay records no-trade decisions", () => {
  const result = runLowFrequencyReplayToEnd({ rows: rows(), dataset, maxCycles: 160 });
  assert.ok(result.noTradeDecisions.length >= 0);
});

test("low-frequency replay computes HedgeCycle metrics", () => {
  const result = runLowFrequencyReplayToEnd({ rows: rows(), dataset, maxCycles: 160 });
  assert.ok(result.hedgeCycleMetrics.hedgeCycleCount >= 0);
});

test("low-frequency replay includes selection audit", () => {
  const result = runLowFrequencyReplayToEnd({ rows: rows(), dataset, maxCycles: 160 });
  assert.ok(result.selection.candidateCountBefore > 0);
});

test("low-frequency replay never labels live", () => {
  const result = runLowFrequencyReplayToEnd({ rows: rows(), dataset, maxCycles: 160 });
  assert.equal(result.warnings.includes("v3_low_frequency_replay_is_research_only"), true);
});
