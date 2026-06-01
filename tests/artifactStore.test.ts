import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeArtifactHash, getArtifactById, listArtifacts, saveJsonArtifact, saveMarkdownReport } from "../src/lib/artifactStore.ts";

function root(): string {
  return mkdtempSync(join(tmpdir(), "hermes-artifacts-"));
}

test("artifact store saves markdown report with hash", () => {
  const base = root();
  const record = saveMarkdownReport({ markdown: "# Report\n", filename: "report.md", root: base, linkedExperimentId: "exp1", linkedStrategyVersion: "v1" });
  assert.equal(record.sha256.length, 64);
  assert.equal(record.linkedExperimentId, "exp1");
});

test("artifact store saves json artifacts and lists them", () => {
  const base = root();
  const record = saveJsonArtifact({ artifact: { ok: true }, filename: "batch.json", type: "batch_report", root: base });
  const artifacts = listArtifacts(base);
  assert.ok(artifacts.some((artifact) => artifact.artifactId === record.artifactId));
  assert.equal(getArtifactById(record.artifactId, base)?.sha256, record.sha256);
});

test("artifact hash is deterministic", () => {
  assert.equal(computeArtifactHash("abc"), computeArtifactHash("abc"));
  assert.notEqual(computeArtifactHash("abc"), computeArtifactHash("abcd"));
});
