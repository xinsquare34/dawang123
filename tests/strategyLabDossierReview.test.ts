import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { reviewStrategyLabDossier } from "../src/lib/strategyLabDossierReview.ts";

const requiredMarkdown = [
  "# Hermes Strategy Lab Dossier",
  "No Live Execution",
  "60 percent rebate is a cost scenario, not alpha",
  "Safety Boundary",
  "Local Build Gate",
  "Real Data Gate",
  "Dataset Manifest",
  "Entry Lab",
  "Exit Lab",
  "Stoploss Matrix",
  "Takeprofit Matrix",
  "Trailing Stop Matrix",
  "Time Stop Matrix",
  "Position Sizing Lab",
  "Fee/Rebate Scenario Matrix",
  "Fake Breakout Filter Lab",
  "Candidate Ranking",
  "Paper Replay",
  "Signal Registry Bridge",
  "Failure Memory Bridge",
  "Promotion Decision"
].join("\n");

test("strategy lab dossier review passes required dossier", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-"));
  const md = join(dir, "d.md");
  const json = join(dir, "d.json");
  writeFileSync(md, requiredMarkdown);
  writeFileSync(json, JSON.stringify({ candidatePromotionAudit: {}, localBuildGate: {}, realDataGate: {} }));
  assert.equal(reviewStrategyLabDossier({ dossierPath: md, jsonPath: json }).verdict, "pass");
});

test("strategy lab dossier review warns missing section", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-"));
  const md = join(dir, "d.md");
  const json = join(dir, "d.json");
  writeFileSync(md, "No Live Execution");
  writeFileSync(json, "{}");
  assert.equal(reviewStrategyLabDossier({ dossierPath: md, jsonPath: json }).verdict, "warning");
});

test("strategy lab dossier review blocks forbidden words", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-"));
  const md = join(dir, "d.md");
  const json = join(dir, "d.json");
  writeFileSync(md, `${requiredMarkdown}\nAUTO TRADE`);
  writeFileSync(json, "{}");
  assert.equal(reviewStrategyLabDossier({ dossierPath: md, jsonPath: json }).verdict, "blocked");
});

test("strategy lab dossier review checks frontend build status", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-"));
  const md = join(dir, "d.md");
  const json = join(dir, "d.json");
  writeFileSync(md, requiredMarkdown);
  writeFileSync(json, "{}");
  assert.equal(reviewStrategyLabDossier({ dossierPath: md, jsonPath: json }).containsFrontendBuildStatus, true);
});

test("strategy lab dossier review reports missing files as warning", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-"));
  assert.equal(reviewStrategyLabDossier({ dossierPath: join(dir, "missing.md"), jsonPath: join(dir, "missing.json") }).verdict, "warning");
});
