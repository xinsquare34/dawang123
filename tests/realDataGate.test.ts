import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRealDataGate } from "../src/lib/realDataGate.ts";
import type { UserOfflineDatasetCatalog } from "../src/lib/userOfflineDataCatalog.ts";

function catalog(datasets: Array<{ symbol: string; timeframe: string; readyForTrial: boolean; readinessVerdict?: "not_ready" | "limited_trial" | "ready_for_trial"; blockingReasons?: string[] }>): UserOfflineDatasetCatalog {
  return {
    generatedAt: "2026-05-23T00:00:00.000Z",
    candidateCount: datasets.length,
    readyCount: datasets.filter((dataset) => dataset.readyForTrial).length,
    blockedCount: datasets.filter((dataset) => (dataset.blockingReasons ?? []).length > 0).length,
    limitedTrialCount: datasets.filter((dataset) => dataset.readinessVerdict === "limited_trial").length,
    bySymbol: {},
    byTimeframe: {},
    bySourceLabel: {},
    warnings: [],
    datasets: datasets.map((dataset, index) => ({
      datasetKey: `d${index}`,
      csvPath: "x.csv",
      metaPath: "x.meta.json",
      sourceType: "user_offline",
      sourceLabel: "user_offline_export",
      exchangeLabel: "user_provided",
      rowCount: 5000,
      readinessScore: 90,
      readinessVerdict: dataset.readinessVerdict ?? "ready_for_trial",
      timeIntegrityVerdict: "pass",
      dataQualityVerdict: "pass",
      warnings: [],
      hash: `hash${index}`,
      startTime: 1,
      endTime: 2,
      blockingReasons: dataset.blockingReasons ?? [],
      ...dataset
    }))
  };
}

test("real data gate waits with no candidates", () => {
  assert.equal(evaluateRealDataGate(catalog([])).verdict, "waiting_for_user_data");
});

test("real data gate detects single ready dataset", () => {
  assert.equal(evaluateRealDataGate(catalog([{ symbol: "BTCUSDT", timeframe: "5m", readyForTrial: true }])).verdict, "single_dataset_ready");
});

test("real data gate requires symbol/timeframe coverage for multi readiness", () => {
  const gate = evaluateRealDataGate(catalog([
    { symbol: "BTCUSDT", timeframe: "5m", readyForTrial: true },
    { symbol: "ETHUSDT", timeframe: "15m", readyForTrial: true },
    { symbol: "SOLUSDT", timeframe: "5m", readyForTrial: true }
  ]));
  assert.equal(gate.verdict, "multi_dataset_ready");
});

test("real data gate marks insufficient multi coverage", () => {
  const gate = evaluateRealDataGate(catalog([
    { symbol: "BTCUSDT", timeframe: "5m", readyForTrial: true },
    { symbol: "ETHUSDT", timeframe: "5m", readyForTrial: true }
  ]));
  assert.equal(gate.verdict, "insufficient_coverage");
});

test("real data gate blocks when candidates are blocked", () => {
  assert.equal(evaluateRealDataGate(catalog([{ symbol: "BTCUSDT", timeframe: "5m", readyForTrial: false, blockingReasons: ["meta_missing"] }])).verdict, "blocked");
});
