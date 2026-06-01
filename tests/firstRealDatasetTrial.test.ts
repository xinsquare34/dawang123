import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runFirstRealDatasetTrial } from "../src/lib/firstRealDatasetTrial.ts";

function writeOfflineFixture(rowCount = 240): { root: string; csvPath: string; metadataPath: string; outputDir: string } {
  const root = mkdtempSync(join(tmpdir(), "hermes-real-trial-"));
  const csvPath = join(root, "BTCUSDT_5m_2024_2025_user_offline.csv");
  const metadataPath = join(root, "BTCUSDT_5m_2024_2025_user_offline.meta.json");
  const outputDir = join(root, "research");
  const rows = ["timestamp,open,high,low,close,volume,symbol,timeframe,source"];
  let price = 100;
  for (let index = 0; index < rowCount; index += 1) {
    price += Math.sin(index / 12) * 0.2 + 0.03;
    const open = price;
    const close = price + Math.sin(index / 5) * 0.1;
    const high = Math.max(open, close) + 0.4;
    const low = Math.min(open, close) - 0.4;
    rows.push(`${1700000000000 + index * 300000},${open.toFixed(4)},${high.toFixed(4)},${low.toFixed(4)},${close.toFixed(4)},${(120 + index).toFixed(2)},BTCUSDT,5m,user_offline_fixture`);
  }
  writeFileSync(csvPath, `${rows.join("\n")}\n`);
  writeFileSync(metadataPath, JSON.stringify({
    sourceLabel: "user_offline_export",
    exchangeLabel: "user_provided_exchange_name",
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceType: "user_offline",
    exportedAt: "2025-01-01T00:00:00.000Z",
    notes: "Test fixture only. No credential material stored."
  }, null, 2));
  return { root, csvPath, metadataPath, outputDir };
}

test("first real dataset trial creates manifest, lineage, experiment, run, and artifacts", () => {
  const fixture = writeOfflineFixture();
  const result = runFirstRealDatasetTrial({
    csvPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyVersionId: "trend_momentum@phase5",
    strategyName: "Trend Momentum",
    parameterSet: { adx: 20, volumeRatio: 1.2 },
    costScenario: "normal_exchange_cost",
    validationConfig: { trainWindow: 80, testWindow: 40, stepSize: 40 },
    outputDir: fixture.outputDir
  });
  assert.equal(result.datasetManifest.sourceType, "user_offline");
  assert.equal(result.dataLineageRecord.transformType, "import");
  assert.ok(result.experimentRecord.experimentId.startsWith("exp_"));
  assert.ok(result.runResult.runId.startsWith("run_"));
  assert.equal(result.artifactRecords.length, 4);
  assert.equal(existsSync(result.finalMarkdownReportPath), true);
  assert.equal(existsSync(result.finalJsonReportPath), true);
});

test("first real dataset trial flags insufficient history without blocking local research output", () => {
  const fixture = writeOfflineFixture(180);
  const result = runFirstRealDatasetTrial({
    csvPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyVersionId: "trend_momentum@phase5",
    strategyName: "Trend Momentum",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    validationConfig: { trainWindow: 80, testWindow: 40, stepSize: 40 },
    outputDir: fixture.outputDir
  });
  assert.equal(result.verdict, "needs_more_data");
  assert.ok(result.warnings.includes("insufficient_history"));
  assert.equal(result.datasetManifest.promotionCap, "L3_WALK_FORWARD_PASS");
});

test("first real dataset trial preserves no-live safety status", () => {
  const fixture = writeOfflineFixture();
  const result = runFirstRealDatasetTrial({
    csvPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyVersionId: "trend_momentum@phase5",
    strategyName: "Trend Momentum",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    validationConfig: { trainWindow: 80, testWindow: 40, stepSize: 40 },
    outputDir: fixture.outputDir
  });
  assert.equal(result.safetyStatus.status, "SYSTEM SAFE");
  assert.equal(result.promotionDecision.liveAllowed, false);
});

test("first real dataset trial creates artifact manifest with verified hashes", () => {
  const fixture = writeOfflineFixture();
  runFirstRealDatasetTrial({
    csvPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyVersionId: "trend_momentum@phase5",
    strategyName: "Trend Momentum",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    validationConfig: { trainWindow: 80, testWindow: 40, stepSize: 40 },
    outputDir: fixture.outputDir
  });
  const manifest = JSON.parse(readFileSync(join(fixture.outputDir, "artifacts_manifest.json"), "utf8")) as { integrityStatus: string; totalCount: number };
  assert.equal(manifest.integrityStatus, "verified");
  assert.equal(manifest.totalCount, 4);
});

test("first real dataset trial dossier avoids prohibited recommendation terms", () => {
  const fixture = writeOfflineFixture();
  const result = runFirstRealDatasetTrial({
    csvPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyVersionId: "trend_momentum@phase5",
    strategyName: "Trend Momentum",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    validationConfig: { trainWindow: 80, testWindow: 40, stepSize: 40 },
    outputDir: fixture.outputDir
  });
  const markdown = readFileSync(result.finalMarkdownReportPath, "utf8");
  assert.match(markdown, /Hermes Institutional Research Dossier/);
  assert.doesNotMatch(markdown, /\bBUY\b|\bSELL\b|\bGO LIVE\b|\bAUTO TRADE\b/);
});
