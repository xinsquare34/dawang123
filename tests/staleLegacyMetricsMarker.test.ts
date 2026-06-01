import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { markPhase15MetricsStale, scanLegacySingleAccountArtifacts, writeStaleMetricsReport } from "../src/lib/staleLegacyMetricsMarker.ts";

function root() {
  const dir = mkdtempSync(join(tmpdir(), "stale-metrics-"));
  mkdirSync(join(dir, "dossiers"), { recursive: true });
  return dir;
}

test("stale marker scans legacy candidate ranking artifacts", () => {
  const dir = root();
  writeFileSync(join(dir, "dossiers", "legacy.md"), "Strategy Candidate Ranking netAfterCostScore");
  assert.equal(scanLegacySingleAccountArtifacts(dir).length, 1);
});

test("stale marker writes report", () => {
  const dir = root();
  writeFileSync(join(dir, "dossiers", "legacy.md"), "Strategy Candidate Ranking netAfterCostScore");
  const report = writeStaleMetricsReport(dir);
  assert.ok(report.staleCount > 0);
});

test("stale marker report is json serializable", () => {
  const dir = root();
  const report = writeStaleMetricsReport(dir);
  assert.equal(JSON.parse(readFileSync(join(dir, "indexes", "stale_legacy_metrics.json"), "utf8")).generatedAt, report.generatedAt);
});

test("stale marker warns if no legacy artifacts detected", () => {
  assert.ok(markPhase15MetricsStale(root()).warnings.includes("no_legacy_artifacts_detected"));
});

test("stale marker replacement metric points to hedge cycle metric", () => {
  const dir = root();
  writeFileSync(join(dir, "dossiers", "legacy.md"), "single account single leg");
  assert.equal(scanLegacySingleAccountArtifacts(dir)[0]?.replacementMetric, "hedgeCycleNetPnl");
});
