import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { markAccountingAffectedArtifactsStale, writeAccountingStaleArtifactReport } from "../src/lib/accountingStaleArtifactMarker.ts";

test("accounting stale marker finds null hedge-cycle profit factor", () => {
  const root = mkdtempSync(join(tmpdir(), "stale-marker-"));
  mkdirSync(join(root, "indexes"), { recursive: true });
  mkdirSync(join(root, "dossiers"), { recursive: true });
  writeFileSync(join(root, "indexes", "a.json"), JSON.stringify({ hedgeCycleProfitFactorNet: null }));
  const report = markAccountingAffectedArtifactsStale({ workspaceRoot: root });
  assert.equal(report.staleCount, 1);
  assert.equal(report.artifacts[0]?.staleReason, "profit_factor_denominator_missing");
});

test("accounting stale marker ignores unrelated artifacts", () => {
  const root = mkdtempSync(join(tmpdir(), "stale-marker-clean-"));
  mkdirSync(join(root, "indexes"), { recursive: true });
  writeFileSync(join(root, "indexes", "a.json"), JSON.stringify({ ok: true }));
  const report = markAccountingAffectedArtifactsStale({ workspaceRoot: root });
  assert.equal(report.verdict, "pass");
});

test("accounting stale marker detects markdown denominator language", () => {
  const root = mkdtempSync(join(tmpdir(), "stale-marker-md-"));
  mkdirSync(join(root, "dossiers"), { recursive: true });
  writeFileSync(join(root, "dossiers", "a.md"), "profit factor loss denominator missing");
  const report = markAccountingAffectedArtifactsStale({ workspaceRoot: root });
  assert.equal(report.staleCount, 1);
});

test("accounting stale marker writer persists replacement artifact", () => {
  const root = mkdtempSync(join(tmpdir(), "stale-marker-write-"));
  const out = join(root, "report.json");
  const report = writeAccountingStaleArtifactReport(markAccountingAffectedArtifactsStale({ workspaceRoot: root }), out);
  const parsed = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(parsed.staleCount, report.staleCount);
});
