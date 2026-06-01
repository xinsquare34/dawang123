import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeArtifactHash } from "../src/lib/artifactStore.ts";
import { reviewRealOfflineDossier } from "../src/lib/realOfflineDossierReview.ts";

function writeDossier(markdown: string, json = "{}"): { md: string; jsonPath: string } {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-"));
  const md = join(dir, "trial_institutional_dossier.md");
  const jsonPath = join(dir, "trial_institutional_dossier.json");
  writeFileSync(md, markdown);
  writeFileSync(jsonPath, json);
  return { md, jsonPath };
}

const fullMarkdown = [
  "# Hermes Institutional Research Dossier",
  "## Safety Boundary",
  "## Dataset Manifest",
  "## Data Lineage",
  "## Experiment Registry",
  "- runId: run_1",
  "## TCA",
  "## Slippage Sensitivity",
  "## Rebate Sensitivity",
  "## Promotion Decision",
  "This is not live trading and not investment advice."
].join("\n");

test("dossier review passes complete markdown/json pair", () => {
  const paths = writeDossier(fullMarkdown);
  const review = reviewRealOfflineDossier({ dossierPath: paths.md, jsonPath: paths.jsonPath });
  assert.equal(review.verdict, "PASS");
  assert.equal(review.hasMarkdown, true);
  assert.equal(review.hasJson, true);
});

test("dossier review warns on missing json pair", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-dossier-review-missing-"));
  const md = join(dir, "trial_institutional_dossier.md");
  writeFileSync(md, fullMarkdown);
  const review = reviewRealOfflineDossier({ dossierPath: md, jsonPath: join(dir, "missing.json") });
  assert.equal(review.verdict, "WARNING");
  assert.equal(review.hasJson, false);
});

test("dossier review blocks forbidden words", () => {
  const paths = writeDossier(`${fullMarkdown}\nGO LIVE`);
  const review = reviewRealOfflineDossier({ dossierPath: paths.md, jsonPath: paths.jsonPath });
  assert.equal(review.verdict, "BLOCKED");
  assert.ok(review.forbiddenWordsFound.includes("GO LIVE"));
});

test("dossier review blocks hash mismatch", () => {
  const paths = writeDossier(fullMarkdown);
  const review = reviewRealOfflineDossier({ dossierPath: paths.md, jsonPath: paths.jsonPath, expectedMarkdownHash: computeArtifactHash("different") });
  assert.equal(review.verdict, "BLOCKED");
  assert.equal(review.hashVerified, false);
});

test("dossier review warns when required section is absent", () => {
  const paths = writeDossier("# Hermes Institutional Research Dossier\n## Safety Boundary\nThis is not live trading.");
  const review = reviewRealOfflineDossier({ dossierPath: paths.md, jsonPath: paths.jsonPath });
  assert.equal(review.verdict, "WARNING");
  assert.equal(review.containsDatasetManifest, false);
});

test("dossier review detects no investment advice notice", () => {
  const paths = writeDossier(fullMarkdown.replace("not investment advice", ""));
  const review = reviewRealOfflineDossier({ dossierPath: paths.md, jsonPath: paths.jsonPath });
  assert.equal(review.containsNoInvestmentAdviceNotice, true);
});
