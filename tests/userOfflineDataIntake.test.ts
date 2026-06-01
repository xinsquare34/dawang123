import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildUserOfflineIntakeReport, listUserOfflineCandidates, validateUserOfflineDataPair } from "../src/lib/userOfflineDataIntake.ts";

function writePair(input: { meta?: Record<string, unknown>; rows?: number; filename?: string } = {}): { dir: string; csvPath: string; metaPath: string } {
  const dir = mkdtempSync(join(tmpdir(), "hermes-user-offline-"));
  const filename = input.filename ?? "BTCUSDT_5m_2024_2025_user_offline.csv";
  const csvPath = join(dir, filename);
  const metaPath = join(dir, filename.replace(/\.csv$/, ".meta.json"));
  const lines = ["timestamp,open,high,low,close,volume,symbol,timeframe"];
  for (let index = 0; index < (input.rows ?? 240); index += 1) {
    const price = 100 + index * 0.01;
    lines.push(`${1700000000000 + index * 300000},${price},${price + 0.3},${price - 0.3},${price + 0.1},100,BTCUSDT,5m`);
  }
  writeFileSync(csvPath, `${lines.join("\n")}\n`);
  if (input.meta !== undefined) writeFileSync(metaPath, JSON.stringify(input.meta));
  return { dir, csvPath, metaPath };
}

const validMeta = {
  sourceLabel: "user_offline_export",
  exchangeLabel: "user_provided_exchange_name",
  symbol: "BTCUSDT",
  timeframe: "5m",
  sourceType: "user_offline",
  exportedAt: "2026-05-22T00:00:00.000Z",
  timezone: "UTC",
  notes: "User-provided offline historical OHLCV. No credential material stored."
};

test("user offline intake accepts paired CSV and metadata for trial", () => {
  const pair = writePair({ meta: validMeta });
  const report = validateUserOfflineDataPair(pair.csvPath, pair.metaPath);
  assert.equal(report.csvExists, true);
  assert.equal(report.metaExists, true);
  assert.equal(report.readyForTrial, true);
  assert.equal(report.rowCount, 240);
});

test("user offline intake blocks missing metadata", () => {
  const pair = writePair();
  const report = validateUserOfflineDataPair(pair.csvPath, pair.metaPath);
  assert.equal(report.readyForTrial, false);
  assert.ok(report.blockingReasons.includes("meta_json_required"));
});

test("user offline intake blocks wrong source type", () => {
  const pair = writePair({ meta: { ...validMeta, sourceType: "synthetic" } });
  const report = validateUserOfflineDataPair(pair.csvPath, pair.metaPath);
  assert.equal(report.readyForTrial, false);
  assert.ok(report.blockingReasons.includes("source_type_must_be_user_offline"));
});

test("user offline intake blocks missing symbol and timeframe", () => {
  const pair = writePair({ meta: { sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", sourceType: "user_offline" } });
  const report = validateUserOfflineDataPair(pair.csvPath, pair.metaPath);
  assert.equal(report.readyForTrial, false);
  assert.ok(report.blockingReasons.includes("symbol_timeframe_required"));
});

test("user offline intake blocks sensitive metadata keys", () => {
  const pair = writePair({ meta: { ...validMeta, apiKey: "blocked" } });
  const report = validateUserOfflineDataPair(pair.csvPath, pair.metaPath);
  assert.equal(report.readyForTrial, false);
  assert.ok(report.blockingReasons.includes("metadata_contains_forbidden_sensitive_key"));
});

test("user offline intake allows short history trial but emits warning", () => {
  const pair = writePair({ meta: validMeta, rows: 20 });
  const report = validateUserOfflineDataPair(pair.csvPath, pair.metaPath);
  assert.equal(report.readyForTrial, true);
  assert.ok(report.warnings.includes("insufficient_history"));
});

test("user offline intake lists candidates in directory", () => {
  const pair = writePair({ meta: validMeta });
  assert.equal(listUserOfflineCandidates(pair.dir).length, 1);
  assert.equal(buildUserOfflineIntakeReport(pair.dir).length, 1);
});

test("user offline intake rejects missing required CSV fields", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-user-offline-bad-"));
  const csvPath = join(dir, "bad.csv");
  const metaPath = join(dir, "bad.meta.json");
  writeFileSync(csvPath, "timestamp,open,high,low,volume\n1,1,1,1,1\n");
  writeFileSync(metaPath, JSON.stringify(validMeta));
  const report = validateUserOfflineDataPair(csvPath, metaPath);
  assert.equal(report.readyForTrial, false);
  assert.ok(report.blockingReasons.includes("missing_required_fields"));
});
