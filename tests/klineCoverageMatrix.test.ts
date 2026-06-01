import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildKlineCoverageMatrix, saveKlineCoverageMatrix } from "../src/lib/klineCoverageMatrix.ts";
import type { KlineWorkspaceDatasetCatalog } from "../src/lib/klineWorkspaceDatasetCatalog.ts";

function catalog(): KlineWorkspaceDatasetCatalog {
  return { generatedAt: "x", datasetCount: 2, bySymbol: { BTCUSDT: 1, ETHUSDT: 1 }, byTimeframe: { "5m": 2 }, byMonthCoverage: { "2026-03": 2 }, readyForStrategyLabCount: 2, limitedCount: 0, blockedCount: 0, warnings: [], datasets: [
    { datasetVersionId: "a", symbol: "BTCUSDT", timeframe: "5m", csvPath: "a.csv", metaPath: "a.meta.json", rowCount: 10, startTime: 1, endTime: 2, monthCoverage: ["2026-03"], qualityScore: 100, sha256: "a", readyForStrategyLab: true, warnings: [] },
    { datasetVersionId: "b", symbol: "ETHUSDT", timeframe: "5m", csvPath: "b.csv", metaPath: "b.meta.json", rowCount: 10, startTime: 1, endTime: 2, monthCoverage: ["2026-03"], qualityScore: 100, sha256: "b", readyForStrategyLab: true, warnings: [] }
  ] };
}

test("coverage matrix builds cells", () => {
  const matrix = buildKlineCoverageMatrix({ catalog: catalog(), symbols: ["BTCUSDT"], timeframes: ["5m"], months: ["2026-03"] });
  assert.equal(matrix.coverageCells.length, 1);
  assert.equal(matrix.coverageCells[0]!.exists, true);
});

test("coverage matrix detects missing cells", () => {
  const matrix = buildKlineCoverageMatrix({ catalog: catalog(), symbols: ["BTCUSDT"], timeframes: ["15m"], months: ["2026-03"] });
  assert.equal(matrix.missingCells.length, 1);
});

test("coverage matrix requires BTC and ETH batch coverage", () => {
  const matrix = buildKlineCoverageMatrix({ catalog: catalog(), symbols: ["BTCUSDT", "ETHUSDT"], timeframes: ["5m"], months: ["2026-03"] });
  assert.equal(matrix.sufficientCoverage, true);
});

test("coverage matrix warns on incomplete Batch 1 and 2", () => {
  const matrix = buildKlineCoverageMatrix({ catalog: catalog(), symbols: ["BTCUSDT", "ETHUSDT"], timeframes: ["5m", "15m"], months: ["2026-03", "2026-04"] });
  assert.ok(matrix.warnings.includes("batch_1_2_coverage_incomplete"));
});

test("coverage matrix saves file", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-coverage-"));
  const path = saveKlineCoverageMatrix(buildKlineCoverageMatrix({ catalog: catalog() }), root);
  assert.equal(existsSync(path), true);
});

test("coverage matrix preserves row counts", () => {
  const matrix = buildKlineCoverageMatrix({ catalog: catalog(), symbols: ["BTCUSDT"], timeframes: ["5m"], months: ["2026-03"] });
  assert.equal(matrix.coverageCells[0]!.rowCount, 10);
});
