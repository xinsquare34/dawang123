import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureKlineWorkspace } from "../src/lib/klineWorkspace.ts";
import { createKlineDatasetVersionLock, saveKlineDatasetVersionLock } from "../src/lib/klineDatasetVersionLock.ts";
import { buildPaperReplayEligibilityGate, generatePublicKlinePortfolioDossier, recalculatePublicKlineRobustness, runPublicKlineRegimeAudit, runPublicKlineStabilityAudit, runPublicKlineTimeframeAudit } from "../src/lib/publicKlineResearchArtifacts.ts";

function seed(root: string, symbol = "BTCUSDT", timeframe = "5m") {
  const ws = ensureKlineWorkspace(root).workspace;
  const csv = join(ws.normalizedDir, `${symbol}_${timeframe}.csv`);
  const meta = join(ws.normalizedDir, `${symbol}_${timeframe}.meta.json`);
  const rows = ["timestamp,open,high,low,close,volume"];
  for (let i = 0; i < 40; i += 1) rows.push(`${1700000000000 + i * 300000},1,2,0.5,1.5,10`);
  writeFileSync(csv, rows.join("\n"));
  writeFileSync(meta, JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol, timeframe, sourceType: "user_offline" }));
  saveKlineDatasetVersionLock(createKlineDatasetVersionLock({ normalizedCsvPath: csv, metaPath: meta, sourceManifests: [`${symbol}-${timeframe}-2026-03.json`] }), root);
}

test("public kline stability audit writes json and markdown", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-artifacts-"));
  seed(root);
  const output = runPublicKlineStabilityAudit(root);
  assert.equal(existsSync(output.jsonPath), true);
  assert.equal(existsSync(output.mdPath), true);
});

test("public kline regime audit writes report", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-artifacts-"));
  seed(root);
  const output = runPublicKlineRegimeAudit(root);
  assert.ok(output.report.verdict);
});

test("public kline timeframe audit writes report", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-artifacts-"));
  seed(root);
  const output = runPublicKlineTimeframeAudit(root);
  assert.equal(existsSync(output.jsonPath), true);
});

test("public kline robustness writes score", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-artifacts-"));
  seed(root);
  const output = recalculatePublicKlineRobustness(root);
  assert.equal(existsSync(output.path), true);
});

test("public kline portfolio dossier exports md and json", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-artifacts-"));
  seed(root);
  const output = generatePublicKlinePortfolioDossier(root);
  assert.equal(existsSync(output.markdownPath), true);
  assert.equal(existsSync(output.jsonPath), true);
});

test("public kline paper replay eligibility writes gate", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-public-artifacts-"));
  seed(root);
  const output = buildPaperReplayEligibilityGate(root);
  assert.equal(existsSync(output.path), true);
});
