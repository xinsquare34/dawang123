import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { dryRunDualAccountBatchReplay, runDualAccountBatchReplay, summarizeDualAccountBatchReplay } from "../src/lib/dualAccountBatchReplayRunner.ts";

function inputDir() {
  const dir = mkdtempSync(join(tmpdir(), "dual-batch-input-"));
  const rows = ["timestamp,open,high,low,close,volume", ...Array.from({ length: 8 }, (_, i) => `${i * 300000},100,200,99,${100 + i},1000`)].join("\n");
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), rows);
  writeFileSync(join(dir, "BTCUSDT_5m.meta.json"), JSON.stringify({ sourceType: "user_offline", sourceLabel: "public_binance_klines", symbol: "BTCUSDT", timeframe: "5m" }));
  return dir;
}

test("dual account batch replay dry run finds ready data", () => {
  assert.equal(dryRunDualAccountBatchReplay({ inputDir: inputDir() }).executedCount, 1);
});

test("dual account batch replay executes fixture", () => {
  const result = runDualAccountBatchReplay({ inputDir: inputDir(), outDir: mkdtempSync(join(tmpdir(), "dual-batch-out-")), strategyFamily: "dual", strategyVersion: "v1" });
  assert.equal(result.executedCount, 1);
});

test("dual account batch replay writes hedge cycle artifacts", () => {
  const result = runDualAccountBatchReplay({ inputDir: inputDir(), outDir: mkdtempSync(join(tmpdir(), "dual-batch-out-")), strategyFamily: "dual", strategyVersion: "v1" });
  assert.ok(result.replayResults[0]?.journalArtifact.path.endsWith(".json"));
});

test("dual account batch replay summary is explicit", () => {
  const result = runDualAccountBatchReplay({ inputDir: inputDir(), outDir: mkdtempSync(join(tmpdir(), "dual-batch-out-")), strategyFamily: "dual", strategyVersion: "v1" });
  assert.ok(summarizeDualAccountBatchReplay(result).includes("executed=1"));
});

test("dual account batch replay handles missing input as warning", () => {
  assert.equal(dryRunDualAccountBatchReplay({ inputDir: join(tmpdir(), "missing-dual-batch") }).executedCount, 0);
});
