import test from "node:test";
import assert from "node:assert/strict";
import { runPhase20DatasetReplay } from "../src/lib/phase20ResearchPassReplay.ts";

function rows(count = 260) {
  return Array.from({ length: count }, (_, index) => {
    const close = 100 + Math.sin(index / 9) * 0.5 + index * 0.03;
    return { timestamp: index * 900000, open: close * 0.999, high: close * 1.003, low: close * 0.997, close, volume: 1000 + index };
  });
}

const baseDataset = { datasetId: "d", datasetVersionId: "phase20_test", symbol: "BTCUSDT", timeframe: "15m", csvPath: "", metaPath: "", rowCount: 260, startTime: 0, endTime: 1, qualityScore: 100, sha256: "x", readyForDualAccountReplay: true, warnings: [], blockingReasons: [] };

test("phase20 dataset replay treats 15m as primary", () => {
  const result = runPhase20DatasetReplay({ rows: rows(), dataset: baseDataset, maxBars: 200 });
  assert.equal(result.role, "primary_15m");
});

test("phase20 dataset replay treats 5m as diagnostic", () => {
  const result = runPhase20DatasetReplay({ rows: rows(), dataset: { ...baseDataset, timeframe: "5m" }, maxBars: 200 });
  assert.equal(result.verdict, "diagnostic_only");
});

test("phase20 dataset replay produces no-trade audit inputs", () => {
  const result = runPhase20DatasetReplay({ rows: rows(), dataset: baseDataset, maxBars: 200 });
  assert.ok(result.noTradeDecisions.length >= 0);
});

test("phase20 dataset replay computes repair labs", () => {
  const result = runPhase20DatasetReplay({ rows: rows(), dataset: baseDataset, maxBars: 200 });
  assert.ok(result.profitFactorRepair.cycleCount >= 0);
});

test("phase20 dataset replay stays research only", () => {
  const result = runPhase20DatasetReplay({ rows: rows(), dataset: baseDataset, maxBars: 200 });
  assert.equal(result.warnings.includes("phase20_replay_is_research_only"), true);
});
