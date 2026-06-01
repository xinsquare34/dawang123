import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureKlineWorkspace } from "../src/lib/klineWorkspace.ts";
import { buildPublicKlineCandidateTriageSummary, savePublicKlineCandidateTriageSummary } from "../src/lib/publicKlineCandidateTriageSummary.ts";

function addRanking(root: string, downgradeReasons: string[] = []) {
  const ws = ensureKlineWorkspace(root).workspace;
  writeFileSync(join(ws.candidateRankingsDir, "r.json"), JSON.stringify({ candidates: [{ candidateId: "c", datasets: ["d"], verdict: "needs_more_data", downgradeReasons, scoreComponents: { totalScore: 50 } }] }));
}

test("public kline candidate triage handles no candidates", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-triage-"));
  ensureKlineWorkspace(root);
  assert.equal(buildPublicKlineCandidateTriageSummary(root).totalCandidates, 0);
});

test("public kline candidate triage reads ranking artifacts", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-triage-"));
  addRanking(root);
  assert.equal(buildPublicKlineCandidateTriageSummary(root).totalCandidates, 1);
});

test("public kline candidate triage counts rebate dependency", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-triage-"));
  addRanking(root, ["rebate_dependency_high"]);
  assert.equal(buildPublicKlineCandidateTriageSummary(root).byCategory.rejected_rebate_dependent, 1);
});

test("public kline candidate triage saves summary", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-triage-"));
  addRanking(root);
  const path = savePublicKlineCandidateTriageSummary(buildPublicKlineCandidateTriageSummary(root), root);
  assert.equal(existsSync(path), true);
});

test("public kline candidate triage exposes source files", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-triage-"));
  addRanking(root);
  assert.equal(buildPublicKlineCandidateTriageSummary(root).sourceFiles.length, 1);
});
