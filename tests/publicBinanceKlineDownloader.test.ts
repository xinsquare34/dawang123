import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildPublicBinanceKlineUrl, createPublicKlineDownloadManifest, downloadPublicBinanceKlines } from "../src/lib/publicBinanceKlineDownloader.ts";
import { parseArgs } from "../scripts/download-public-binance-klines.mjs";

test("public Binance downloader builds monthly spot URL", () => {
  const url = buildPublicBinanceKlineUrl({ market: "spot", symbol: "BTCUSDT", interval: "5m", month: "2026-04" });
  assert.equal(url, "https://data.binance.vision/data/spot/monthly/klines/BTCUSDT/5m/BTCUSDT-5m-2026-04.zip");
});

test("public Binance downloader builds futures URL", () => {
  assert.match(buildPublicBinanceKlineUrl({ market: "futures", symbol: "BTCUSDT", interval: "5m", month: "2024-01" }), /data\/futures\/um\/monthly/);
});

test("public Binance downloader manifest preserves workspace root", () => {
  const manifest = createPublicKlineDownloadManifest({ sourceId: "binance_public_data", sourceUrl: "u", market: "spot", symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", rawFiles: [], extractedFiles: [], sha256: {}, rowCount: 0, status: "mocked", warnings: [] });
  assert.equal(manifest.workspaceRoot, "k线数据分析");
});

test("public Binance downloader CLI parser accepts arguments", () => {
  const args = parseArgs(["--market", "spot", "--symbol", "ETHUSDT", "--interval", "15m", "--start", "2026-01", "--end", "2026-02"]);
  assert.equal(args.symbol, "ETHUSDT");
  assert.equal(args.interval, "15m");
});

test("public Binance downloader can write manifest with mocked fetch", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-download-"));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  try {
    const manifest = await downloadPublicBinanceKlines({ market: "spot", symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", projectRoot: root, extract: false });
    assert.equal(manifest.status, "downloaded");
    assert.equal(manifest.rawFiles.length, 1);
    assert.equal(existsSync(manifest.rawFiles[0]!), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("public Binance downloader records failed download without fake data", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-download-"));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("missing", { status: 404 });
  try {
    const manifest = await downloadPublicBinanceKlines({ market: "spot", symbol: "BTCUSDT", interval: "5m", start: "2026-04", end: "2026-04", projectRoot: root, extract: false });
    assert.equal(manifest.status, "failed");
    assert.equal(manifest.rawFiles.length, 0);
    assert.match(readFileSync(join(root, "k线数据分析/manifests/download_manifests/spot_BTCUSDT_5m_2026-04_2026-04.json"), "utf8"), /failed/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("public Binance downloader handles a multi-month mocked range", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-download-"));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array([4, 5, 6]), { status: 200 });
  try {
    const manifest = await downloadPublicBinanceKlines({ market: "spot", symbol: "BTCUSDT", interval: "5m", start: "2026-03", end: "2026-04", projectRoot: root, extract: false });
    assert.equal(manifest.status, "downloaded");
    assert.equal(manifest.rawFiles.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
