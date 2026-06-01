import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { auditKlineOverlap, saveKlineOverlapAudit } from "../src/lib/klineOverlapAudit.ts";
import type { KlineDatasetVersionLock } from "../src/lib/klineDatasetVersionLock.ts";

function lock(root: string, rows: string[]): KlineDatasetVersionLock {
  const csv = join(root, "d.csv");
  const meta = join(root, "d.meta.json");
  writeFileSync(csv, `timestamp,open,high,low,close,volume\n${rows.join("\n")}\n`);
  writeFileSync(meta, "{}");
  return { datasetVersionId: "lock1", symbol: "BTCUSDT", timeframe: "5m", months: ["2026-03"], normalizedCsvPath: csv, metaPath: meta, sha256: "x", rowCount: rows.length, startTime: 0, endTime: 0, sourceManifests: [], createdAt: "x", locked: true, notes: [] };
}

test("overlap audit passes clean data", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const report = auditKlineOverlap(lock(root, ["1700000000000,1,2,0.5,1.5,10", "1700000300000,1,2,0.5,1.5,10"]));
  assert.equal(report.verdict, "pass");
});

test("overlap audit normalizes microsecond timestamps before detecting gaps", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const report = auditKlineOverlap(lock(root, ["1700000000000000,1,2,0.5,1.5,10", "1700000300000000,1,2,0.5,1.5,10"]));
  assert.equal(report.verdict, "pass");
  assert.equal(report.gapCount, 0);
});

test("overlap audit rejects unparseable timestamps", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const report = auditKlineOverlap(lock(root, ["bad_timestamp,1,2,0.5,1.5,10"]));
  assert.equal(report.verdict, "reject");
  assert.ok(report.warnings.includes("timestamp_unit_unparseable"));
});

test("overlap audit detects duplicate timestamps", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const report = auditKlineOverlap(lock(root, ["1700000000000,1,2,0.5,1.5,10", "1700000000000,1,2,0.5,1.5,10"]));
  assert.equal(report.duplicateTimestampCount, 1);
});

test("overlap audit detects gaps", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const report = auditKlineOverlap(lock(root, ["1700000000000,1,2,0.5,1.5,10", "1700000900000,1,2,0.5,1.5,10"]));
  assert.ok(report.gapCount > 0);
});

test("overlap audit rejects out of order timestamps", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const report = auditKlineOverlap(lock(root, ["1700000300000,1,2,0.5,1.5,10", "1700000000000,1,2,0.5,1.5,10"]));
  assert.equal(report.verdict, "reject");
});

test("overlap audit saves report", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-overlap-"));
  const path = saveKlineOverlapAudit([auditKlineOverlap(lock(root, ["1700000000000,1,2,0.5,1.5,10"]))], root);
  assert.equal(existsSync(path), true);
});
