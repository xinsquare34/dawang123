import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureKlineWorkspace } from "../src/lib/klineWorkspace.ts";
import { createKlineDatasetVersionLock, saveKlineDatasetVersionLock } from "../src/lib/klineDatasetVersionLock.ts";
import { buildKlineWorkspaceDatasetCatalog, saveKlineWorkspaceDatasetCatalog } from "../src/lib/klineWorkspaceDatasetCatalog.ts";

function add(root: string, symbol = "BTCUSDT", timeframe = "5m") {
  const ws = ensureKlineWorkspace(root).workspace;
  const csv = join(ws.normalizedDir, `${symbol}_${timeframe}.csv`);
  const meta = join(ws.normalizedDir, `${symbol}_${timeframe}.meta.json`);
  const rows = ["timestamp,open,high,low,close,volume"];
  for (let i = 0; i < 30; i += 1) rows.push(`${1700000000000 + i * 300000},1,2,0.5,1.5,10`);
  writeFileSync(csv, rows.join("\n"));
  writeFileSync(meta, JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol, timeframe, sourceType: "user_offline" }));
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: csv, metaPath: meta, sourceManifests: [`${symbol}-${timeframe}-2026-03.json`] });
  saveKlineDatasetVersionLock(lock, root);
}

test("workspace dataset catalog scans normalized datasets", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-catalog-"));
  add(root);
  const catalog = buildKlineWorkspaceDatasetCatalog(root);
  assert.equal(catalog.datasetCount, 1);
  assert.equal(catalog.bySymbol.BTCUSDT, 1);
});

test("workspace dataset catalog includes version lock id", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-catalog-"));
  add(root);
  assert.match(buildKlineWorkspaceDatasetCatalog(root).datasets[0]!.datasetVersionId, /kline_BTCUSDT/);
});

test("workspace dataset catalog warns when lock is missing", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-catalog-"));
  const ws = ensureKlineWorkspace(root).workspace;
  writeFileSync(join(ws.normalizedDir, "a.csv"), "timestamp,open,high,low,close,volume\n1700000000000,1,2,0.5,1.5,10\n");
  writeFileSync(join(ws.normalizedDir, "a.meta.json"), JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  assert.ok(buildKlineWorkspaceDatasetCatalog(root).warnings.includes("dataset_version_lock_missing"));
});

test("workspace dataset catalog groups by timeframe", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-catalog-"));
  add(root, "BTCUSDT", "5m");
  add(root, "BTCUSDT", "15m");
  assert.equal(buildKlineWorkspaceDatasetCatalog(root).byTimeframe["15m"], 1);
});

test("workspace dataset catalog saves index", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-catalog-"));
  add(root);
  const path = saveKlineWorkspaceDatasetCatalog(buildKlineWorkspaceDatasetCatalog(root), root);
  assert.equal(existsSync(path), true);
});

test("workspace dataset catalog exposes ready counts", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-catalog-"));
  add(root);
  assert.equal(buildKlineWorkspaceDatasetCatalog(root).readyForStrategyLabCount, 1);
});
