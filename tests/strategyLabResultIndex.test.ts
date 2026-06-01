import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildStrategyLabResultIndex, detectMissingLinkedArtifacts, queryStrategyLabRuns, summarizeLatestStrategyLabRun } from "../src/lib/strategyLabResultIndex.ts";

function addRun(root: string): string {
  const run = join(root, "run_1");
  mkdirSync(join(run, "strategy_lab_dossiers"), { recursive: true });
  mkdirSync(join(run, "candidate_rankings"), { recursive: true });
  mkdirSync(join(run, "paper_replays", "r1"), { recursive: true });
  mkdirSync(join(run, "matrices"), { recursive: true });
  writeFileSync(join(run, "strategy_lab_dossiers", "d.md"), "# Hermes Strategy Lab Dossier");
  writeFileSync(join(run, "strategy_lab_dossiers", "d.json"), JSON.stringify({}));
  writeFileSync(join(run, "candidate_rankings", "c.json"), JSON.stringify({}));
  writeFileSync(join(run, "paper_replays", "r1", "summary.json"), JSON.stringify({ replayId: "r1" }));
  writeFileSync(join(run, "matrices", "m.json"), JSON.stringify({}));
  return run;
}

test("strategy lab result index warns on missing run directory", () => {
  const root = join(mkdtempSync(join(tmpdir(), "hermes-index-")), "missing");
  const index = buildStrategyLabResultIndex(root);
  assert.equal(index.runCount, 0);
  assert.ok(index.warnings.includes("strategy_lab_runs_directory_missing"));
});

test("strategy lab result index counts run artifacts", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  addRun(root);
  const index = buildStrategyLabResultIndex(root);
  assert.equal(index.runCount, 1);
  assert.equal(index.dossierCount, 1);
  assert.equal(index.candidateRankingCount, 1);
});

test("strategy lab result index query filters runs", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  addRun(root);
  const index = buildStrategyLabResultIndex(root);
  assert.equal(queryStrategyLabRuns(index, (run) => run.runId === "run_1").length, 1);
});

test("strategy lab result summary reports latest run", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  addRun(root);
  assert.match(summarizeLatestStrategyLabRun(buildStrategyLabResultIndex(root)), /run_1/);
});

test("strategy lab result index detects dossier pair mismatch", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  const run = { runId: "r", rootPath: root, dossierMarkdownPaths: ["a.md"], dossierJsonPaths: [], candidateRankingPaths: [], paperReplaySummaryPaths: [], matrixPaths: [], warnings: [] };
  assert.ok(detectMissingLinkedArtifacts(run).includes("dossier_markdown_json_pair_mismatch"));
});

test("strategy lab result index reads workspace sibling dossiers", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  mkdirSync(join(root, "strategy_lab_runs"), { recursive: true });
  mkdirSync(join(root, "dossiers"), { recursive: true });
  writeFileSync(join(root, "dossiers", "d.json"), JSON.stringify({ datasetManifest: { symbol: "BTCUSDT", timeframe: "5m", datasetId: "d1" } }));
  const index = buildStrategyLabResultIndex(join(root, "strategy_lab_runs"));
  assert.equal(index.runsBySymbol.BTCUSDT, 1);
  assert.equal(index.runsByTimeframe["5m"], 1);
});

test("strategy lab result index tracks latest dossier path", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  mkdirSync(join(root, "strategy_lab_runs"), { recursive: true });
  mkdirSync(join(root, "dossiers"), { recursive: true });
  writeFileSync(join(root, "dossiers", "d.md"), "# dossier");
  const index = buildStrategyLabResultIndex(join(root, "strategy_lab_runs"));
  assert.ok(index.latestDossier?.endsWith("d.md"));
});

test("strategy lab result index includes matrix_results sibling", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-index-"));
  mkdirSync(join(root, "strategy_lab_runs"), { recursive: true });
  mkdirSync(join(root, "matrix_results"), { recursive: true });
  writeFileSync(join(root, "matrix_results", "m.json"), "{}");
  assert.equal(buildStrategyLabResultIndex(join(root, "strategy_lab_runs")).matrixCount, 1);
});
