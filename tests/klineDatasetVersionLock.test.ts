import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createKlineDatasetVersionLock, detectVersionHashChange, listKlineDatasetVersionLocks, saveKlineDatasetVersionLock, verifyKlineDatasetVersionLock } from "../src/lib/klineDatasetVersionLock.ts";

function addDataset(root: string): { csv: string; meta: string } {
  const csv = join(root, "BTCUSDT_5m_public.csv");
  const meta = join(root, "BTCUSDT_5m_public.meta.json");
  writeFileSync(csv, "timestamp,open,high,low,close,volume\n1700000000000,1,2,0.5,1.5,10\n1700000300000,1.5,2,1,1.8,11\n");
  writeFileSync(meta, JSON.stringify({ symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return { csv, meta };
}

test("kline dataset version lock captures hash and months", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-lock-"));
  const files = addDataset(root);
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: files.csv, metaPath: files.meta, sourceManifests: ["BTCUSDT-5m-2026-03.json"] });
  assert.match(lock.datasetVersionId, /2026-03/);
  assert.equal(lock.locked, true);
});

test("kline dataset version lock verifies current hash", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-lock-"));
  const files = addDataset(root);
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: files.csv, metaPath: files.meta, sourceManifests: [] });
  assert.equal(verifyKlineDatasetVersionLock(lock).verdict, "pass");
});

test("kline dataset version lock warns on hash change", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-lock-"));
  const files = addDataset(root);
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: files.csv, metaPath: files.meta, sourceManifests: [] });
  writeFileSync(files.csv, `${readFileSync(files.csv, "utf8")}1700000600000,2,3,1,2.5,12\n`);
  assert.equal(verifyKlineDatasetVersionLock(lock).verdict, "warning");
});

test("kline dataset version lock blocks missing csv", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-lock-"));
  const files = addDataset(root);
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: files.csv, metaPath: files.meta, sourceManifests: [] });
  lock.normalizedCsvPath = join(root, "missing.csv");
  assert.equal(verifyKlineDatasetVersionLock(lock).verdict, "blocked");
});

test("kline dataset version lock saves and lists locks", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-lock-"));
  const files = addDataset(root);
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: files.csv, metaPath: files.meta, sourceManifests: [] });
  const path = saveKlineDatasetVersionLock(lock, root);
  assert.equal(existsSync(path), true);
  assert.equal(listKlineDatasetVersionLocks(root).length, 1);
});

test("kline dataset version lock detects changed versions", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-lock-"));
  const files = addDataset(root);
  const lock = createKlineDatasetVersionLock({ normalizedCsvPath: files.csv, metaPath: files.meta, sourceManifests: [] });
  writeFileSync(files.csv, "timestamp,open,high,low,close,volume\n1700000000000,2,3,1,2.5,10\n");
  assert.ok(detectVersionHashChange([lock])[0]?.includes("dataset_hash_changed_after_lock"));
});
