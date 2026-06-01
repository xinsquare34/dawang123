import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runRepairedDualAccountBatchReplay, runRepairedDualAccountReplayToEnd } from "../src/lib/repairedDualAccountReplay.ts";
import type { DualAccountReplayDataset } from "../src/lib/dualAccountDatasetDiscovery.ts";

function rows(length = 80) {
  return Array.from({ length }, (_, index) => ({
    timestamp: index * 300000,
    open: 100 + index * 0.2,
    high: 102 + index * 0.3,
    low: 98 + index * 0.1,
    close: 100 + index * 0.25,
    volume: 1000 + index,
    symbol: "BTCUSDT",
    timeframe: "5m"
  }));
}

function dataset(root: string): DualAccountReplayDataset {
  const csv = join(root, "BTCUSDT_5m_public_binance_user_offline.csv");
  const meta = join(root, "BTCUSDT_5m_public_binance_user_offline.meta.json");
  const datasetRows = rows(5200);
  writeFileSync(csv, `timestamp,open,high,low,close,volume\n${datasetRows.map((row) => `${row.timestamp},${row.open},${row.high},${row.low},${row.close},${row.volume}`).join("\n")}\n`);
  writeFileSync(meta, JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline", exportedAt: new Date().toISOString(), timezone: "UTC" }));
  return { datasetId: "d", datasetVersionId: "v1234567890", symbol: "BTCUSDT", timeframe: "5m", csvPath: csv, metaPath: meta, rowCount: datasetRows.length, startTime: datasetRows[0]!.timestamp, endTime: datasetRows.at(-1)!.timestamp, qualityScore: 100, sha256: "x", readyForDualAccountReplay: true, warnings: [], blockingReasons: [] };
}

test("repaired replay creates research-only result", () => {
  const result = runRepairedDualAccountReplayToEnd({ rows: rows(), dataset: dataset(mkdtempSync(join(tmpdir(), "repair-replay-"))), maxCycles: 50 });
  assert.equal(result.candidateSet, "combined_repair_v1");
});

test("repaired replay records filtered cycles", () => {
  const result = runRepairedDualAccountReplayToEnd({ rows: rows(), dataset: dataset(mkdtempSync(join(tmpdir(), "repair-replay-"))), maxCycles: 50 });
  assert.ok(result.filteredCycleCount >= 0);
});

test("repaired replay keeps hedge cycle metrics shape", () => {
  const result = runRepairedDualAccountReplayToEnd({ rows: rows(), dataset: dataset(mkdtempSync(join(tmpdir(), "repair-replay-"))), maxCycles: 50 });
  assert.equal(typeof result.hedgeCycleMetrics.hedgeCycleCount, "number");
});

test("repaired batch replay writes artifacts", () => {
  const root = mkdtempSync(join(tmpdir(), "repair-replay-"));
  const input = join(root, "input");
  const out = join(root, "out");
  mkdirSync(input);
  dataset(input);
  const result = runRepairedDualAccountBatchReplay({ inputDir: input, outDir: out, maxDatasets: 1 });
  assert.equal(result.executedCount, 1);
});

test("repaired batch replay reports missing directory without throwing", () => {
  const root = mkdtempSync(join(tmpdir(), "repair-replay-"));
  const result = runRepairedDualAccountBatchReplay({ inputDir: join(root, "missing"), outDir: join(root, "out"), maxDatasets: 1 });
  assert.equal(result.executedCount, 0);
});
