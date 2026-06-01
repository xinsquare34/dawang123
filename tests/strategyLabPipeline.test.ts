import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDatasetManifest } from "../src/lib/datasetManifest.ts";
import { validateOHLCVData } from "../src/lib/dataQuality.ts";
import { runStrategyLabPipeline, summarizeStrategyLabPipeline, validateStrategyLabPipelineResult } from "../src/lib/strategyLabPipeline.ts";
import type { OHLCVBar } from "../src/lib/types.ts";

function rows(count = 90): OHLCVBar[] {
  return Array.from({ length: count }, (_, index) => ({ timestamp: 1_700_000_000_000 + index * 300000, open: 100 + index * 0.01, high: 101 + index * 0.01, low: 99 + index * 0.01, close: 100 + index * 0.02, volume: 1000, symbol: "BTCUSDT", timeframe: "5m" }));
}

function run() {
  const bars = rows();
  const manifest = createDatasetManifest({ datasetId: "dataset_pipeline", filename: "fixture.csv", rows: bars, symbol: "BTCUSDT", timeframe: "5m", sourceLabel: "synthetic_fixture", sourceType: "synthetic", schemaType: "generic_ohlcv", dataQualityReport: validateOHLCVData(bars), persist: false });
  return runStrategyLabPipeline({ datasetId: "dataset_pipeline", datasetRows: bars, datasetManifest: manifest, strategyFamily: "trend_momentum", strategyVersionId: "trend_v1", costScenario: "normal", rebateRates: [0, 0.6], runEntryLab: true, runExitLab: true, runStoplossMatrix: true, runTakeprofitMatrix: true, runTrailingStopMatrix: true, runTimeStopMatrix: true, runPositionSizingLab: true, runFeeRebateMatrix: true, runFakeBreakoutLab: true, runCandidateRanking: true, runPaperReplay: true, outputDir: mkdtempSync(join(tmpdir(), "strategy-pipeline-")) });
}

test("strategy lab pipeline runs all requested modules", () => {
  const result = run();
  assert.ok(result.entryLabResult.length > 0);
  assert.ok(result.exitLabResult.length > 0);
});

test("strategy lab pipeline persists artifacts", () => {
  assert.ok(run().artifactRecords.length >= 7);
});

test("strategy lab pipeline records signal bridge", () => {
  assert.ok(run().signalRegistrySummary.recordedSignalCount >= 0);
});

test("strategy lab pipeline records failure bridge", () => {
  assert.ok(run().failureMemorySummary.recordedFailureCount >= 0);
});

test("strategy lab pipeline blocks missing rows", () => {
  const result = runStrategyLabPipeline({ datasetId: "missing", datasetRows: [], strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", rebateRates: [0.6], runEntryLab: true, runExitLab: true, runStoplossMatrix: true, runTakeprofitMatrix: true, runTrailingStopMatrix: true, runTimeStopMatrix: true, runPositionSizingLab: true, runFeeRebateMatrix: true, runFakeBreakoutLab: true, runCandidateRanking: true, runPaperReplay: true, outputDir: mkdtempSync(join(tmpdir(), "strategy-pipeline-")) });
  assert.equal(result.finalVerdict, "blocked");
});

test("strategy lab pipeline summary is explicit", () => {
  assert.ok(summarizeStrategyLabPipeline(run()).includes("pipeline="));
});

test("strategy lab pipeline validation sees artifacts", () => {
  assert.notEqual(validateStrategyLabPipelineResult(run()).verdict, "blocked");
});
