import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeArtifactHash } from "../src/lib/artifactStore.ts";
import { createDownloadedDatasetManifest, linkToDatasetManifest, saveDownloadedDatasetManifest, verifyDownloadedDatasetManifest } from "../src/lib/downloadedDatasetManifest.ts";

function makeFiles(root: string): { csv: string; meta: string } {
  const csv = join(root, "d.csv");
  const meta = join(root, "d.meta.json");
  writeFileSync(csv, "timestamp,open,high,low,close,volume\n1700000000000,1,2,0.5,1.5,10\n");
  writeFileSync(meta, JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return { csv, meta };
}

test("downloaded dataset manifest creates safety boundary flags", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-downloaded-manifest-"));
  const files = makeFiles(root);
  const manifest = createDownloadedDatasetManifest({ sourceId: "binance_public_data", sourceUrl: "u", downloadManifestPath: "m", normalizedCsvPath: files.csv, metaPath: files.meta, symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rowCount: 1, sha256Raw: "raw", sha256Normalized: computeArtifactHash(readFileSync(files.csv)), provenanceStatus: "valid" });
  assert.equal(manifest.noApiKeyUsed, true);
  assert.equal(manifest.noAccountData, true);
  assert.equal(manifest.noOrderData, true);
});

test("downloaded dataset manifest verifies hash", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-downloaded-manifest-"));
  const files = makeFiles(root);
  const manifest = createDownloadedDatasetManifest({ sourceId: "binance_public_data", sourceUrl: "u", downloadManifestPath: "m", normalizedCsvPath: files.csv, metaPath: files.meta, symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rowCount: 1, sha256Raw: "raw", sha256Normalized: computeArtifactHash(readFileSync(files.csv)), provenanceStatus: "valid" });
  assert.equal(verifyDownloadedDatasetManifest(manifest).verdict, "pass");
});

test("downloaded dataset manifest blocks mismatch", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-downloaded-manifest-"));
  const files = makeFiles(root);
  const manifest = createDownloadedDatasetManifest({ sourceId: "binance_public_data", sourceUrl: "u", downloadManifestPath: "m", normalizedCsvPath: files.csv, metaPath: files.meta, symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rowCount: 1, sha256Raw: "raw", sha256Normalized: "bad", provenanceStatus: "valid" });
  assert.equal(verifyDownloadedDatasetManifest(manifest).verdict, "blocked");
});

test("downloaded dataset manifest saves to kline workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-downloaded-manifest-"));
  const files = makeFiles(root);
  const manifest = createDownloadedDatasetManifest({ sourceId: "binance_public_data", sourceUrl: "u", downloadManifestPath: "m", normalizedCsvPath: files.csv, metaPath: files.meta, symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rowCount: 1, sha256Raw: "raw", sha256Normalized: computeArtifactHash(readFileSync(files.csv)), provenanceStatus: "valid" });
  const path = saveDownloadedDatasetManifest(manifest, root);
  assert.equal(existsSync(path), true);
});

test("downloaded dataset manifest links to Hermes dataset manifest", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-downloaded-manifest-"));
  const files = makeFiles(root);
  const manifest = createDownloadedDatasetManifest({ sourceId: "binance_public_data", sourceUrl: "u", downloadManifestPath: "m", normalizedCsvPath: files.csv, metaPath: files.meta, symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rowCount: 1, sha256Raw: "raw", sha256Normalized: computeArtifactHash(readFileSync(files.csv)), provenanceStatus: "valid" });
  assert.equal(linkToDatasetManifest(manifest).sourceType, "user_offline");
});

test("downloaded dataset manifest blocks missing normalized CSV", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-downloaded-manifest-"));
  const meta = join(root, "d.meta.json");
  writeFileSync(meta, JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  const manifest = createDownloadedDatasetManifest({ sourceId: "binance_public_data", sourceUrl: "u", downloadManifestPath: "m", normalizedCsvPath: join(root, "missing.csv"), metaPath: meta, symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rowCount: 0, sha256Raw: "raw", sha256Normalized: "missing", provenanceStatus: "valid" });
  assert.equal(manifest.verdict, "blocked");
  assert.ok(verifyDownloadedDatasetManifest(manifest).reasons.includes("normalized_csv_missing"));
});
