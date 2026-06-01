import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { exportInstitutionalResearchDossierFiles } from "../src/lib/batchReportExporter.ts";
import { runFirstRealDatasetTrial } from "../src/lib/firstRealDatasetTrial.ts";
import { generateInstitutionalResearchDossierMarkdown, type InstitutionalResearchDossier } from "../src/lib/report.ts";

function trial() {
  const root = mkdtempSync(join(tmpdir(), "hermes-dossier-"));
  const csvPath = join(root, "offline.csv");
  const metadataPath = join(root, "offline.meta.json");
  const rows = ["timestamp,open,high,low,close,volume,symbol,timeframe"];
  for (let index = 0; index < 220; index += 1) {
    const price = 100 + Math.sin(index / 8) + index * 0.02;
    rows.push(`${1700000000000 + index * 300000},${price},${price + 0.4},${price - 0.4},${price + 0.1},${100 + index},BTCUSDT,5m`);
  }
  writeFileSync(csvPath, `${rows.join("\n")}\n`);
  writeFileSync(metadataPath, JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_provided_exchange_name", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return runFirstRealDatasetTrial({
    csvPath,
    metadataPath,
    strategyVersionId: "trend_momentum@phase5",
    strategyName: "Trend Momentum",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    validationConfig: { trainWindow: 80, testWindow: 40, stepSize: 40 },
    outputDir: join(root, "research")
  });
}

test("institutional dossier markdown contains all major sections", () => {
  const result = trial();
  const markdown = readFileSync(result.finalMarkdownReportPath, "utf8");
  for (const section of ["Executive Summary", "Safety Boundary", "Local Build Verification", "User Offline Data Intake", "Dataset Manifest", "Data Quality", "Data Lineage", "Market Regime Coverage", "Strategy Version", "Experiment Registry", "Reproducibility", "Backtest", "Walk-forward", "Block Permutation", "TCA", "Advanced Cost Scenarios", "Slippage Sensitivity", "Rebate Sensitivity", "Portfolio Risk", "Artifact Manifest", "Promotion Decision", "Known Limitations", "Required Next Actions"]) {
    assert.match(markdown, new RegExp(`## ${section}`));
  }
});

test("institutional dossier exports both markdown and json", () => {
  const result = trial();
  assert.equal(existsSync(result.finalMarkdownReportPath), true);
  assert.equal(existsSync(result.finalJsonReportPath), true);
  const json = JSON.parse(readFileSync(result.finalJsonReportPath, "utf8")) as InstitutionalResearchDossier;
  assert.equal(json.datasetManifest.sourceType, "user_offline");
  assert.equal(json.safetyStatus.status, "SYSTEM SAFE");
  assert.equal(json.localBuildVerification?.finalVerdict, "unverified");
  assert.equal(json.userOfflineDataIntake?.readyForTrial, true);
});

test("institutional dossier includes hashes and source labels", () => {
  const result = trial();
  const markdown = readFileSync(result.finalMarkdownReportPath, "utf8");
  assert.match(markdown, /sha256/);
  assert.match(markdown, /sourceType: user_offline/);
  assert.match(markdown, /configHash/);
  assert.match(markdown, /resultHash/);
});

test("institutional dossier generator sanitizes prohibited recommendation terms", () => {
  const result = trial();
  const dossier = JSON.parse(readFileSync(result.finalJsonReportPath, "utf8")) as InstitutionalResearchDossier;
  const markdown = generateInstitutionalResearchDossierMarkdown({ ...dossier, executiveSummary: "BUY SELL GO LIVE AUTO TRADE guaranteed profit real execution ready" });
  assert.doesNotMatch(markdown, /\bBUY\b|\bSELL\b|\bGO LIVE\b|\bAUTO TRADE\b|guaranteed profit|real execution ready/);
});

test("institutional dossier batch exporter writes explicit files", () => {
  const result = trial();
  const dossier = JSON.parse(readFileSync(result.finalJsonReportPath, "utf8")) as InstitutionalResearchDossier;
  const outputDir = mkdtempSync(join(tmpdir(), "hermes-dossier-export-"));
  const paths = exportInstitutionalResearchDossierFiles({ dossier, outputDir, basename: "phase5_dossier" });
  assert.equal(existsSync(paths.markdownPath), true);
  assert.equal(existsSync(paths.jsonPath), true);
});

test("institutional dossier states offline-only and no real order boundaries", () => {
  const result = trial();
  const markdown = readFileSync(result.finalMarkdownReportPath, "utf8");
  assert.match(markdown, /This is offline historical research only/);
  assert.match(markdown, /This is not live trading/);
  assert.match(markdown, /This does not use API keys/);
  assert.match(markdown, /This does not submit real orders/);
  assert.match(markdown, /Backtest results do not imply future performance/);
});
