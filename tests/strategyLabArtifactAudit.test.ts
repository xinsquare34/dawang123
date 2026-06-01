import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { auditStrategyLabArtifacts } from "../src/lib/strategyLabArtifactAudit.ts";
import type { StrategyLabRunIndexEntry } from "../src/lib/strategyLabResultIndex.ts";

function makeRun(root: string, markdown = "Research / Backtest / Paper / Testnet-ready / No Live Execution"): StrategyLabRunIndexEntry {
  mkdirSync(join(root, "strategy_lab_dossiers"), { recursive: true });
  mkdirSync(join(root, "candidate_rankings"), { recursive: true });
  mkdirSync(join(root, "paper_replays", "r"), { recursive: true });
  mkdirSync(join(root, "matrices"), { recursive: true });
  const md = join(root, "strategy_lab_dossiers", "d.md");
  const json = join(root, "strategy_lab_dossiers", "d.json");
  const ranking = join(root, "candidate_rankings", "c.json");
  const replay = join(root, "paper_replays", "r", "summary.json");
  const matrix = join(root, "matrices", "m.json");
  writeFileSync(md, markdown);
  writeFileSync(json, JSON.stringify({ signalRegistryBridge: { recordedSignalCount: 0 }, failureMemoryBridge: { recordedFailureCount: 0 } }));
  writeFileSync(ranking, JSON.stringify({ candidateCount: 0 }));
  writeFileSync(replay, JSON.stringify({ replayId: "r" }));
  writeFileSync(matrix, JSON.stringify({ matrixId: "m" }));
  return { runId: "r", rootPath: root, dossierMarkdownPaths: [md], dossierJsonPaths: [json], candidateRankingPaths: [ranking], paperReplaySummaryPaths: [replay], matrixPaths: [matrix], warnings: [] };
}

test("strategy lab artifact audit passes complete run", () => {
  const run = makeRun(mkdtempSync(join(tmpdir(), "hermes-artifact-audit-")));
  assert.equal(auditStrategyLabArtifacts(run).verdict, "pass");
});

test("strategy lab artifact audit warns missing matrix", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-artifact-audit-"));
  const run = makeRun(root);
  run.matrixPaths = [];
  assert.equal(auditStrategyLabArtifacts(run).verdict, "warning");
});

test("strategy lab artifact audit blocks forbidden words", () => {
  const run = makeRun(mkdtempSync(join(tmpdir(), "hermes-artifact-audit-")), "BUY");
  assert.equal(auditStrategyLabArtifacts(run).verdict, "blocked");
});

test("strategy lab artifact audit reports missing path", () => {
  const run = makeRun(mkdtempSync(join(tmpdir(), "hermes-artifact-audit-")));
  run.candidateRankingPaths = [join(run.rootPath, "missing.json")];
  assert.ok(auditStrategyLabArtifacts(run).missingArtifacts.some((item) => item.includes("missing.json")));
});

test("strategy lab artifact audit exposes bridge booleans", () => {
  const report = auditStrategyLabArtifacts(makeRun(mkdtempSync(join(tmpdir(), "hermes-artifact-audit-"))));
  assert.equal(report.hasSignalRegistry, true);
  assert.equal(report.hasFailureMemory, true);
});
