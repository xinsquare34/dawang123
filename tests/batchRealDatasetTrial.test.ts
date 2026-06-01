import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { dryRunBatchRealDatasetTrials, runBatchRealDatasetTrials, summarizeBatchTrialResults } from "../src/lib/batchRealDatasetTrial.ts";

function csv(rows = 220): string {
  const lines = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < rows; index += 1) {
    const price = 100 + Math.sin(index / 10) + index * 0.02;
    lines.push(`${1700000000000 + index * 300000},${price},${price + 1},${price - 1},${price + 0.2},${100 + index}`);
  }
  return lines.join("\n");
}

test("batch real dataset trial dry run skips when no ready data", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-batch-trial-"));
  const result = dryRunBatchRealDatasetTrials({ inputDir: dir, outputDir: join(dir, "out"), strategyName: "Trend Momentum", strategyVersionId: "trend_momentum_v1", parameterSet: {}, costScenario: "normal_exchange_cost", dryRun: true });
  assert.equal(result.executedCount, 0);
  assert.equal(result.auditStatus, "WARNING");
});

test("batch real dataset trial executes ready local fixture", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-batch-trial-"));
  const out = join(dir, "out");
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), csv());
  writeFileSync(join(dir, "BTCUSDT_5m.meta.json"), JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  const result = runBatchRealDatasetTrials({ inputDir: dir, outputDir: out, strategyName: "Trend Momentum", strategyVersionId: "trend_momentum_v1", parameterSet: { adx: 20 }, costScenario: "normal_exchange_cost", dryRun: false, maxDatasets: 1 });
  assert.equal(result.executedCount, 1);
  assert.ok(result.batchDossierPath);
  assert.ok(result.batchJsonPath);
});

test("batch real dataset trial summary is explicit", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-batch-trial-"));
  const result = dryRunBatchRealDatasetTrials({ inputDir: dir, outputDir: join(dir, "out"), strategyName: "Trend Momentum", strategyVersionId: "trend_momentum_v1", parameterSet: {}, costScenario: "normal_exchange_cost", dryRun: true });
  assert.match(summarizeBatchTrialResults(result).text, /executed=0/);
});

test("batch real dataset trial CLI dry run emits summary", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-batch-trial-"));
  const output = execFileSync("node", ["scripts/run-batch-real-dataset-trials.mjs", "--input-dir", dir, "--out", join(dir, "out"), "--dry-run"], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { auditStatus: string; executedCount: number };
  assert.equal(parsed.auditStatus, "WARNING");
  assert.equal(parsed.executedCount, 0);
});
