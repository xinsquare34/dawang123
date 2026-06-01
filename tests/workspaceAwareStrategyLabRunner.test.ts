import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureKlineWorkspace, getKlineWorkspacePaths } from "../src/lib/klineWorkspace.ts";
import { runRealDatasetStrategyLab } from "../src/lib/realDatasetStrategyLabRunner.ts";
import { runBatchStrategyLab } from "../src/lib/batchStrategyLabRunner.ts";

function addWorkspaceFixture(root: string): { csv: string; meta: string } {
  const workspace = ensureKlineWorkspace(root).workspace;
  const csv = join(workspace.normalizedDir, "BTCUSDT_5m_public_binance_user_offline.csv");
  const meta = join(workspace.normalizedDir, "BTCUSDT_5m_public_binance_user_offline.meta.json");
  const rows = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < 90; index += 1) rows.push(`${1_700_000_000_000 + index * 300000},100,101,99,${100 + index * 0.1},1000`);
  writeFileSync(csv, rows.join("\n"));
  writeFileSync(meta, JSON.stringify({ sourceLabel: "public_binance_klines", exchangeLabel: "binance_public_data", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return { csv, meta };
}

test("workspace-aware single strategy lab writes dossier into kline dossiers", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-runner-"));
  const fixture = addWorkspaceFixture(root);
  const workspace = getKlineWorkspacePaths(root);
  const result = runRealDatasetStrategyLab({ csvPath: fixture.csv, metaPath: fixture.meta, strategyFamily: "trend_momentum", strategyVersionId: "trend_momentum_v1", outputDir: workspace.strategyLabRunsDir, costScenario: "normal_exchange_cost" });
  assert.ok(result.dossierPath?.includes("k线数据分析/dossiers"));
  assert.equal(existsSync(result.dossierPath!), true);
});

test("workspace-aware single strategy lab reports real data gate from normalized input dir", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-runner-"));
  const fixture = addWorkspaceFixture(root);
  const workspace = getKlineWorkspacePaths(root);
  const result = runRealDatasetStrategyLab({ csvPath: fixture.csv, metaPath: fixture.meta, strategyFamily: "trend_momentum", strategyVersionId: "trend_momentum_v1", outputDir: workspace.strategyLabRunsDir, costScenario: "normal_exchange_cost" });
  const dossier = JSON.parse(readFileSync(result.dossierJsonPath!, "utf8")) as { realDataGate: { verdict: string; readyForTrialCount: number } };
  assert.equal(dossier.realDataGate.verdict, "single_dataset_ready");
  assert.equal(dossier.realDataGate.readyForTrialCount, 1);
});

test("workspace-aware single strategy lab writes matrices into matrix_results", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-runner-"));
  const fixture = addWorkspaceFixture(root);
  const workspace = getKlineWorkspacePaths(root);
  runRealDatasetStrategyLab({ csvPath: fixture.csv, metaPath: fixture.meta, strategyFamily: "trend_momentum", strategyVersionId: "trend_momentum_v1", outputDir: workspace.strategyLabRunsDir, costScenario: "normal_exchange_cost" });
  assert.ok(readdirSync(workspace.matrixResultsDir).some((file) => file.endsWith(".json")));
});

test("workspace-aware single strategy lab writes candidate rankings into workspace folder", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-runner-"));
  const fixture = addWorkspaceFixture(root);
  const workspace = getKlineWorkspacePaths(root);
  runRealDatasetStrategyLab({ csvPath: fixture.csv, metaPath: fixture.meta, strategyFamily: "trend_momentum", strategyVersionId: "trend_momentum_v1", outputDir: workspace.strategyLabRunsDir, costScenario: "normal_exchange_cost" });
  assert.ok(readdirSync(workspace.candidateRankingsDir).some((file) => file.endsWith(".json")));
});

test("workspace-aware batch strategy lab can read kline normalized input dir", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-runner-"));
  addWorkspaceFixture(root);
  const workspace = getKlineWorkspacePaths(root);
  const result = runBatchStrategyLab({ inputDir: workspace.normalizedDir, outputDir: workspace.strategyLabRunsDir, strategyFamily: "trend_momentum", strategyVersionId: "trend_momentum_v1", costScenario: "normal_exchange_cost", dryRun: false });
  assert.equal(result.executedCount, 1);
});
