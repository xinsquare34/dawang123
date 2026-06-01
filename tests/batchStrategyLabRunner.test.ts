import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { dryRunBatchStrategyLab, runBatchStrategyLab, summarizeBatchStrategyLab } from "../src/lib/batchStrategyLabRunner.ts";
import { parseArgs } from "../scripts/run-batch-strategy-lab.mjs";

function addFixture(dir: string): void {
  const rows = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < 70; index += 1) rows.push(`${1_700_000_000_000 + index * 300000},100,101,99,${100 + index * 0.01},1000`);
  writeFileSync(join(dir, "BTCUSDT_5m_user_offline.csv"), rows.join("\n"));
  writeFileSync(join(dir, "BTCUSDT_5m_user_offline.meta.json"), JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_provided_exchange_name", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
}

test("batch strategy lab dry run warns without ready data", () => {
  const result = dryRunBatchStrategyLab({ inputDir: mkdtempSync(join(tmpdir(), "batch-lab-")), outputDir: mkdtempSync(join(tmpdir(), "batch-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: true });
  assert.equal(result.auditStatus, "WARNING");
});

test("batch strategy lab dry run detects ready data", () => {
  const dir = mkdtempSync(join(tmpdir(), "batch-lab-"));
  addFixture(dir);
  assert.equal(dryRunBatchStrategyLab({ inputDir: dir, outputDir: mkdtempSync(join(tmpdir(), "batch-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: true }).readyCount, 1);
});

test("batch strategy lab executes ready fixture", () => {
  const dir = mkdtempSync(join(tmpdir(), "batch-lab-"));
  addFixture(dir);
  const result = runBatchStrategyLab({ inputDir: dir, outputDir: mkdtempSync(join(tmpdir(), "batch-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: false });
  assert.equal(result.executedCount, 1);
});

test("batch strategy lab writes batch summary", () => {
  const dir = mkdtempSync(join(tmpdir(), "batch-lab-"));
  addFixture(dir);
  const result = runBatchStrategyLab({ inputDir: dir, outputDir: mkdtempSync(join(tmpdir(), "batch-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: false });
  assert.ok(result.batchDossierPath);
});

test("batch strategy lab summary is explicit", () => {
  const result = dryRunBatchStrategyLab({ inputDir: mkdtempSync(join(tmpdir(), "batch-lab-")), outputDir: mkdtempSync(join(tmpdir(), "batch-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: true });
  assert.ok(summarizeBatchStrategyLab(result).includes("executed="));
});

test("batch strategy lab parser accepts Phase 13 filters", () => {
  const args = parseArgs(["--input-dir", "in", "--symbol", "BTCUSDT", "--timeframe", "5m", "--max-datasets", "2", "--fail-fast", "true", "--dry-run"]);
  assert.equal(args.symbol, "BTCUSDT");
  assert.equal(args.timeframe, "5m");
  assert.equal(args.maxDatasets, 2);
  assert.equal(args.failFast, true);
});

test("batch strategy lab dry run honors symbol filter", () => {
  const dir = mkdtempSync(join(tmpdir(), "batch-lab-"));
  addFixture(dir);
  const result = dryRunBatchStrategyLab({ inputDir: dir, outputDir: mkdtempSync(join(tmpdir(), "batch-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: true, symbol: "ETHUSDT" });
  assert.equal(result.readyCount, 0);
});

test("batch strategy lab CLI reports catalog summary", () => {
  const dir = mkdtempSync(join(tmpdir(), "batch-lab-"));
  const output = execFileSync("node", ["scripts/run-batch-strategy-lab.mjs", "--input-dir", dir, "--out", mkdtempSync(join(tmpdir(), "batch-out-")), "--dry-run"], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { catalogSummary: { readyCount: number }; warnings: string[] };
  assert.equal(parsed.catalogSummary.readyCount, 0);
  assert.ok(parsed.warnings.includes("no_ready_user_offline_data"));
});
