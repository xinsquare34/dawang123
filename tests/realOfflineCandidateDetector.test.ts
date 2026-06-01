import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { detectRealOfflineCandidatePairs } from "../src/lib/userOfflineDataIntake.ts";

const validMeta = {
  sourceLabel: "user_offline_export",
  exchangeLabel: "user_provided_exchange_name",
  symbol: "BTCUSDT",
  timeframe: "5m",
  sourceType: "user_offline",
  exportedAt: "2026-05-22T00:00:00.000Z",
  timezone: "UTC"
};

function writeCsv(dir: string, filename = "BTCUSDT_5m_2024_2025_user_offline.csv", includeClose = true): string {
  const path = join(dir, filename);
  const headers = includeClose ? "timestamp,open,high,low,close,volume,symbol,timeframe" : "timestamp,open,high,low,volume,symbol,timeframe";
  const row = includeClose ? "1700000000000,1,2,0.5,1.5,100,BTCUSDT,5m" : "1700000000000,1,2,0.5,100,BTCUSDT,5m";
  writeFileSync(path, `${headers}\n${row}\n`);
  return path;
}

test("candidate detector returns empty array when user offline directory is absent", () => {
  const dir = join(mkdtempSync(join(tmpdir(), "hermes-no-candidates-")), "missing");
  assert.deepEqual(detectRealOfflineCandidatePairs(dir), []);
});

test("candidate detector marks valid pair as warning when history is short", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-candidate-"));
  writeCsv(dir);
  writeFileSync(join(dir, "BTCUSDT_5m_2024_2025_user_offline.meta.json"), JSON.stringify(validMeta));
  const [candidate] = detectRealOfflineCandidatePairs(dir);
  assert.equal(candidate?.readyForTrial, true);
  assert.equal(candidate?.pairStatus, "warning");
  assert.ok(candidate?.warnings.includes("insufficient_history"));
});

test("candidate detector blocks missing metadata", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-candidate-missing-meta-"));
  writeCsv(dir);
  const [candidate] = detectRealOfflineCandidatePairs(dir);
  assert.equal(candidate?.pairStatus, "missing_meta");
  assert.equal(candidate?.readyForTrial, false);
});

test("candidate detector blocks non-user-offline source type", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-candidate-source-"));
  writeCsv(dir);
  writeFileSync(join(dir, "BTCUSDT_5m_2024_2025_user_offline.meta.json"), JSON.stringify({ ...validMeta, sourceType: "synthetic" }));
  const [candidate] = detectRealOfflineCandidatePairs(dir);
  assert.equal(candidate?.pairStatus, "blocked");
  assert.ok(candidate?.blockingReasons.includes("source_type_must_be_user_offline"));
});

test("candidate detector flags sensitive metadata fields", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-candidate-sensitive-"));
  writeCsv(dir);
  writeFileSync(join(dir, "BTCUSDT_5m_2024_2025_user_offline.meta.json"), JSON.stringify({ ...validMeta, secretKey: "blocked" }));
  const [candidate] = detectRealOfflineCandidatePairs(dir);
  assert.equal(candidate?.hasSensitiveFields, true);
  assert.equal(candidate?.readyForTrial, false);
});

test("candidate detector blocks missing required CSV fields", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-candidate-fields-"));
  writeCsv(dir, "BTCUSDT_5m_2024_2025_user_offline.csv", false);
  writeFileSync(join(dir, "BTCUSDT_5m_2024_2025_user_offline.meta.json"), JSON.stringify(validMeta));
  const [candidate] = detectRealOfflineCandidatePairs(dir);
  assert.equal(candidate?.readyForTrial, false);
  assert.equal(candidate?.contractVerdict, "missing_required_fields");
});

test("candidate detector exposes symbol timeframe and provenance labels", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-candidate-labels-"));
  writeCsv(dir);
  writeFileSync(join(dir, "BTCUSDT_5m_2024_2025_user_offline.meta.json"), JSON.stringify(validMeta));
  const [candidate] = detectRealOfflineCandidatePairs(dir);
  assert.equal(candidate?.symbol, "BTCUSDT");
  assert.equal(candidate?.timeframe, "5m");
  assert.equal(candidate?.sourceLabel, "user_offline_export");
  assert.equal(candidate?.exchangeLabel, "user_provided_exchange_name");
});
