import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeArtifactHash, saveMarkdownReport, type ResearchArtifactRecord } from "../src/lib/artifactStore.ts";
import { buildArtifactManifestIndex, detectHashMismatch, detectMissingArtifacts, queryArtifactsByExperiment, queryArtifactsByStrategyVersion, verifyArtifactIntegrity } from "../src/lib/artifactManifest.ts";

function tempRoot(): string {
  return mkdtempSync(join(tmpdir(), "hermes-artifacts-"));
}

test("artifact manifest index verifies saved report integrity", () => {
  const root = tempRoot();
  const artifact = saveMarkdownReport({
    markdown: "# Strategy Judgment Report\n\nNo live execution.",
    filename: "report.md",
    linkedExperimentId: "exp_1",
    linkedStrategyVersion: "trend@1",
    root,
    summary: "test report"
  });
  const index = buildArtifactManifestIndex({ records: [artifact] });
  assert.equal(index.totalCount, 1);
  assert.equal(index.integrityStatus, "verified");
  assert.equal(index.artifacts[0]!.integrityVerified, true);
  assert.equal(verifyArtifactIntegrity(artifact.path, artifact.sha256), true);
});

test("artifact manifest detects missing artifacts", () => {
  const missing: ResearchArtifactRecord = {
    artifactId: "artifact_missing",
    type: "strategy_report",
    createdAt: new Date(0).toISOString(),
    path: join(tempRoot(), "missing.md"),
    sha256: computeArtifactHash("missing"),
    linkedExperimentId: "exp_missing",
    linkedStrategyVersion: "trend@1",
    summary: "missing"
  };
  const index = buildArtifactManifestIndex({ records: [missing] });
  assert.equal(index.integrityStatus, "missing_artifacts");
  assert.equal(detectMissingArtifacts(index.artifacts).length, 1);
});

test("artifact manifest detects hash mismatch after mutation", () => {
  const root = tempRoot();
  const artifact = saveMarkdownReport({ markdown: "original", filename: "report.md", root });
  const index = buildArtifactManifestIndex({ records: [artifact] });
  writeFileSync(artifact.path, "mutated");
  assert.equal(detectHashMismatch(index.artifacts).length, 1);
});

test("artifact manifest queries by experiment and strategy version", () => {
  const root = tempRoot();
  const first = saveMarkdownReport({ markdown: "first", filename: "first.md", linkedExperimentId: "exp_a", linkedStrategyVersion: "trend@1", root });
  const second = saveMarkdownReport({ markdown: "second", filename: "second.md", linkedExperimentId: "exp_b", linkedStrategyVersion: "mean@1", root });
  const index = buildArtifactManifestIndex({ records: [first, second] });
  assert.equal(queryArtifactsByExperiment(index, "exp_a").length, 1);
  assert.equal(queryArtifactsByStrategyVersion(index, "mean@1").length, 1);
});

test("artifact manifest can be written to an index file", () => {
  const root = tempRoot();
  const artifact = saveMarkdownReport({ markdown: "indexed", filename: "indexed.md", root });
  const manifestPath = join(root, "artifacts_manifest.json");
  const index = buildArtifactManifestIndex({ records: [artifact], manifestPath });
  assert.equal(index.totalCount, 1);
  assert.equal(verifyArtifactIntegrity(artifact.path, artifact.sha256), true);
});
