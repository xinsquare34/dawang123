import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadDownloadManifests, normalizePublicKlineBatch } from "../src/lib/publicKlineBatchNormalizer.ts";
import { parseArgs } from "../scripts/normalize-public-kline-batch.mjs";
import type { PublicKlineDownloadManifest } from "../src/lib/publicBinanceKlineDownloader.ts";

function addManifest(root: string, symbol = "BTCUSDT", interval = "5m", month = "2026-03"): string {
  const csv = join(root, `${symbol}-${interval}-${month}.csv`);
  writeFileSync(csv, "1700000000000,100,101,99,100.5,12\n1700000300000,101,102,100,101.5,13\n");
  const manifest: PublicKlineDownloadManifest = { sourceId: "binance_public_data", sourceUrl: "u", market: "spot", symbol, interval: interval as "5m", start: month, end: month, downloadedAt: "x", rawFiles: [], extractedFiles: [csv], sha256: {}, rowCount: 2, status: "downloaded", warnings: [], workspaceRoot: "k线数据分析" };
  const manifestRoot = join(root, "k线数据分析/manifests/download_manifests");
  mkdirSync(manifestRoot, { recursive: true });
  const path = join(manifestRoot, `${symbol}_${interval}_${month}.json`);
  writeFileSync(path, JSON.stringify(manifest));
  return path;
}

test("batch normalizer loads download manifests", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-normalize-"));
  const path = addManifest(root);
  assert.equal(loadDownloadManifests(join(root, "k线数据分析/manifests/download_manifests"))[0]?.path, path);
});

test("batch normalizer writes normalized dataset and lock", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-normalize-"));
  addManifest(root);
  const report = normalizePublicKlineBatch({ projectRoot: root });
  assert.equal(report.normalizedCount, 1);
  assert.equal(existsSync(report.items[0]!.result.normalizedCsvPath), true);
  assert.match(report.items[0]!.datasetVersionLock.datasetVersionId, /BTCUSDT/);
});

test("batch normalizer filters symbols", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-normalize-"));
  addManifest(root, "BTCUSDT");
  addManifest(root, "ETHUSDT");
  const report = normalizePublicKlineBatch({ projectRoot: root, symbols: ["ETHUSDT"] });
  assert.equal(report.normalizedCount, 1);
  assert.equal(report.items[0]!.symbol, "ETHUSDT");
});

test("batch normalizer report warns when no manifests exist", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-normalize-"));
  const report = normalizePublicKlineBatch({ projectRoot: root });
  assert.equal(report.normalizedCount, 0);
  assert.ok(report.warnings.includes("no_downloaded_manifests_to_normalize"));
});

test("batch normalizer CLI parser accepts manifest root", () => {
  assert.equal(parseArgs(["--manifest-root", "x"]).manifestRoot, "x");
});

test("batch normalizer writes downloaded dataset manifest", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-normalize-"));
  addManifest(root);
  normalizePublicKlineBatch({ projectRoot: root });
  const text = readFileSync(join(root, "k线数据分析/manifests/dataset_manifests/downloaded_datasets.json"), "utf8");
  assert.match(text, /downloaded_BTCUSDT/);
});
