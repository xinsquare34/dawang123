import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildFailureMemoryReport, listFailuresByStrategy, markFailureIncorporated, markFailureReviewed, recordFailure, suggestBlockedRegimesFromFailures, summarizeFailureCategories } from "../src/lib/failureMemoryBank.ts";

function path(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-failures-")), "failure_memory.json");
}

function failure() {
  return { strategyName: "s", strategyVersionId: "v", datasetId: "d", failureCategory: "panic_regime" as const, severity: "high" as const, description: "panic drawdown", evidence: ["dd"], recommendedRuleUpdate: "block panic", blockedRegimes: ["panic"], linkedArtifacts: [] };
}

test("failure memory records failure", () => {
  const p = path();
  const item = recordFailure({ ...failure(), path: p });
  assert.equal(listFailuresByStrategy("v", p)[0]?.failureId, item.failureId);
});

test("failure memory summarizes categories", () => {
  assert.equal(summarizeFailureCategories([{ ...failure(), failureId: "f", createdAt: "now", status: "open" }]).panic_regime, 1);
});

test("failure memory suggests blocked regimes", () => {
  assert.deepEqual(suggestBlockedRegimesFromFailures([{ ...failure(), failureId: "f", createdAt: "now", status: "open" }]), ["panic"]);
});

test("failure memory report counts open and critical", () => {
  const report = buildFailureMemoryReport([{ ...failure(), failureId: "f", createdAt: "now", severity: "critical", status: "open" }]);
  assert.equal(report.openCount, 1);
  assert.equal(report.criticalCount, 1);
});

test("failure memory can mark reviewed and incorporated", () => {
  const p = path();
  const item = recordFailure({ ...failure(), path: p });
  assert.equal(markFailureReviewed(item.failureId, p).status, "reviewed");
  assert.equal(markFailureIncorporated(item.failureId, p).status, "incorporated");
});
