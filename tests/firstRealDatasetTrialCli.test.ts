import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { parseFirstTrialCliArgs } from "../src/lib/cliArgs.ts";

test("first real dataset trial CLI parser reads required arguments", () => {
  const parsed = parseFirstTrialCliArgs(["--csv", "data/file.csv", "--meta", "data/file.meta.json", "--strategy", "trend@v1", "--out", "data/research/out", "--cost", "stress_cost"]);
  assert.equal(parsed.csv, "data/file.csv");
  assert.equal(parsed.meta, "data/file.meta.json");
  assert.equal(parsed.strategy, "trend@v1");
  assert.equal(parsed.out, "data/research/out");
  assert.equal(parsed.costScenario, "stress_cost");
});

test("first real dataset trial CLI parser requires CSV", () => {
  assert.throws(() => parseFirstTrialCliArgs(["--meta", "meta.json"]), /missing required --csv/);
});

test("first real dataset trial CLI parser requires meta", () => {
  assert.throws(() => parseFirstTrialCliArgs(["--csv", "file.csv"]), /missing required --meta/);
});

test("first real dataset trial CLI parser rejects missing flag values", () => {
  assert.throws(() => parseFirstTrialCliArgs(["--csv", "--meta", "meta.json"]), /missing value/);
});

test("first real dataset trial CLI runs on local fixture and prints dossier paths", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-cli-trial-"));
  const csvPath = join(root, "offline.csv");
  const metaPath = join(root, "offline.meta.json");
  const out = join(root, "research");
  const rows = ["timestamp,open,high,low,close,volume,symbol,timeframe"];
  for (let index = 0; index < 180; index += 1) {
    const price = 100 + index * 0.02;
    rows.push(`${1700000000000 + index * 300000},${price},${price + 0.3},${price - 0.3},${price + 0.1},100,BTCUSDT,5m`);
  }
  writeFileSync(csvPath, `${rows.join("\n")}\n`);
  writeFileSync(metaPath, JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  const output = execFileSync("node", ["scripts/run-first-real-dataset-trial.mjs", "--csv", csvPath, "--meta", metaPath, "--strategy", "trend@phase6", "--out", out], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { dossierMarkdownPath: string; dossierJsonPath: string; safetyStatus: string };
  assert.match(parsed.dossierMarkdownPath, /institutional_dossier\.md$/);
  assert.match(parsed.dossierJsonPath, /institutional_dossier\.json$/);
  assert.equal(parsed.safetyStatus, "SYSTEM SAFE");
});
