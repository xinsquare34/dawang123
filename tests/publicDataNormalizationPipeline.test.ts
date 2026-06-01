import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mergeMonthlyKlines, normalizeFromDownloadManifest, normalizePublicKlineToHermesOhlcv, parsePublicKlineCsv, pointerManifestForDataUserOffline, sortAndDedupeKlines, validateNormalizedPublicDataset, writeKlineWorkspaceCsvAndMeta } from "../src/lib/publicDataNormalizationPipeline.ts";
import type { PublicKlineDownloadManifest } from "../src/lib/publicBinanceKlineDownloader.ts";

const line = "1700000000000,100,101,99,100.5,12,1700000299999,1200,10,5,500,0";

test("public normalization parses Binance kline row", () => {
  const rows = parsePublicKlineCsv(line);
  assert.equal(rows[0]?.timestamp, 1700000000000);
  assert.equal(rows[0]?.close, 100.5);
});

test("public normalization sorts and dedupes rows", () => {
  const rows = sortAndDedupeKlines([{ timestamp: 2, open: 1, high: 1, low: 1, close: 1, volume: 1 }, { timestamp: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 }, { timestamp: 2, open: 2, high: 2, low: 2, close: 2, volume: 2 }]);
  assert.deepEqual(rows.map((row) => row.timestamp), [1, 2]);
  assert.equal(rows[1]?.close, 2);
});

test("public normalization writes Hermes OHLCV header", () => {
  assert.match(normalizePublicKlineToHermesOhlcv(parsePublicKlineCsv(line)), /^timestamp,open,high,low,close,volume/);
});

test("public normalization merges monthly klines", () => {
  assert.equal(mergeMonthlyKlines([line, `${1700000300000},101,102,100,101.5,13`]).length, 2);
});

test("public normalization validates clean rows", () => {
  assert.equal(validateNormalizedPublicDataset(parsePublicKlineCsv(line)).verdict, "pass");
});

test("public normalization writes CSV and meta into kline workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-normalize-"));
  const result = writeKlineWorkspaceCsvAndMeta({ rows: parsePublicKlineCsv(line), symbol: "BTCUSDT", interval: "5m", projectRoot: root });
  assert.equal(existsSync(result.normalizedCsvPath), true);
  assert.equal(existsSync(result.metaPath), true);
});

test("public normalization can normalize from download manifest", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-normalize-"));
  const csvPath = join(root, "k.csv");
  writeFileSync(csvPath, `${line}\n`);
  const manifest: PublicKlineDownloadManifest = { sourceId: "binance_public_data", sourceUrl: "u", market: "spot", symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", downloadedAt: "x", rawFiles: [], extractedFiles: [csvPath], sha256: {}, rowCount: 1, status: "downloaded", warnings: [], workspaceRoot: "k线数据分析" };
  const result = normalizeFromDownloadManifest(manifest, root);
  assert.equal(result.rowCount, 1);
});

test("public normalization pointer manifest references workspace files", () => {
  const result = { normalizedCsvPath: "k线数据分析/normalized/user_offline/a.csv", metaPath: "k线数据分析/normalized/user_offline/a.meta.json", rowCount: 1, sha256Normalized: "x", qualityReportPath: "q", warnings: [], verdict: "pass" as const };
  assert.match(pointerManifestForDataUserOffline(result).filename, /pointer/);
});

test("public normalization rejects malformed public kline row", () => {
  assert.throws(() => parsePublicKlineCsv("bad,100,101,99,100.5,12"), /invalid_public_kline_row/);
});
