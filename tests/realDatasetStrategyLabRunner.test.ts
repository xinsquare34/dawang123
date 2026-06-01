import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runRealDatasetStrategyLab } from "../src/lib/realDatasetStrategyLabRunner.ts";

function fixture(dir: string): { csvPath: string; metaPath: string } {
  const rows = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < 80; index += 1) rows.push(`${1_700_000_000_000 + index * 300000},${100 + index},${101 + index},${99 + index},${100.5 + index},1000`);
  const csvPath = join(dir, "BTCUSDT_5m_user_offline.csv");
  const metaPath = join(dir, "BTCUSDT_5m_user_offline.meta.json");
  writeFileSync(csvPath, rows.join("\n"));
  writeFileSync(metaPath, JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_provided_exchange_name", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return { csvPath, metaPath };
}

test("real dataset strategy lab runner waits when intake is not ready", () => {
  const dir = mkdtempSync(join(tmpdir(), "real-runner-"));
  const result = runRealDatasetStrategyLab({ csvPath: join(dir, "missing.csv"), metaPath: join(dir, "missing.meta.json"), strategyFamily: "trend_momentum", strategyVersionId: "trend_v1", outputDir: join(dir, "out"), costScenario: "normal" });
  assert.equal(result.verdict, "waiting_for_user_data");
});

test("real dataset strategy lab runner produces dossier for local fixture", () => {
  const dir = mkdtempSync(join(tmpdir(), "real-runner-"));
  const files = fixture(dir);
  const result = runRealDatasetStrategyLab({ ...files, strategyFamily: "trend_momentum", strategyVersionId: "trend_v1", outputDir: join(dir, "out"), costScenario: "normal" });
  assert.ok(result.dossierPath);
  assert.ok(result.strategyLabPipelineResult);
});

test("real dataset strategy lab runner creates manifest and lineage", () => {
  const dir = mkdtempSync(join(tmpdir(), "real-runner-"));
  const files = fixture(dir);
  const result = runRealDatasetStrategyLab({ ...files, strategyFamily: "trend_momentum", strategyVersionId: "trend_v1", outputDir: join(dir, "out"), costScenario: "normal" });
  assert.ok(result.datasetManifest?.datasetId);
  assert.ok(result.dataLineage?.datasetId);
});

test("real dataset strategy lab runner records promotion audit", () => {
  const dir = mkdtempSync(join(tmpdir(), "real-runner-"));
  const files = fixture(dir);
  const result = runRealDatasetStrategyLab({ ...files, strategyFamily: "trend_momentum", strategyVersionId: "trend_v1", outputDir: join(dir, "out"), costScenario: "normal" });
  assert.ok(result.promotionDecision);
});

test("real dataset strategy lab runner keeps build gate incomplete", () => {
  const dir = mkdtempSync(join(tmpdir(), "real-runner-"));
  const files = fixture(dir);
  const result = runRealDatasetStrategyLab({ ...files, strategyFamily: "trend_momentum", strategyVersionId: "trend_v1", outputDir: join(dir, "out"), costScenario: "normal" });
  assert.ok(result.warnings.includes("paper_replay_without_signals") || result.auditSummary);
});
