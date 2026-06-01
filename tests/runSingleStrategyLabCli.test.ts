import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseArgs } from "../scripts/run-single-strategy-lab.mjs";

function addFixture(dir: string): { csv: string; meta: string } {
  const csv = join(dir, "BTCUSDT_5m_user_offline.csv");
  const meta = join(dir, "BTCUSDT_5m_user_offline.meta.json");
  const rows = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < 80; index += 1) rows.push(`${1_700_000_000_000 + index * 300000},100,101,99,100.5,1000`);
  writeFileSync(csv, rows.join("\n"));
  writeFileSync(meta, JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return { csv, meta };
}

test("single strategy lab CLI parser reads required paths", () => {
  const args = parseArgs(["--csv", "a.csv", "--meta", "a.meta.json", "--strategy-family", "trend_momentum", "--strategy-version", "v1", "--out", "out"]);
  assert.equal(args.csvPath, "a.csv");
  assert.equal(args.metaPath, "a.meta.json");
  assert.equal(args.strategyFamily, "trend_momentum");
});

test("single strategy lab CLI parser rejects missing CSV", () => {
  assert.throws(() => parseArgs(["--meta", "a.meta.json"]), /missing required --csv/);
});

test("single strategy lab CLI warns when data is not ready", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-single-lab-"));
  const csv = join(dir, "bad.csv");
  writeFileSync(csv, "timestamp,open,high,low,close,volume\n1,1,1,1,1,1\n");
  assert.throws(() => execFileSync("node", ["scripts/run-single-strategy-lab.mjs", "--csv", csv, "--meta", join(dir, "missing.meta.json")], { cwd: process.cwd(), stdio: "pipe" }));
});

test("single strategy lab CLI executes local fixture without live execution", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-single-lab-"));
  const fixture = addFixture(dir);
  const output = execFileSync("node", ["scripts/run-single-strategy-lab.mjs", "--csv", fixture.csv, "--meta", fixture.meta, "--out", join(dir, "out")], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { safetyBoundary: string; dossierPath: string | null };
  assert.match(parsed.safetyBoundary, /No Live Execution/);
  assert.ok(parsed.dossierPath);
});

test("single strategy lab CLI writes kline workspace result index", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-single-lab-"));
  const fixture = addFixture(dir);
  const out = join(dir, "k线数据分析", "strategy_lab_runs");
  const output = execFileSync("node", ["scripts/run-single-strategy-lab.mjs", "--csv", fixture.csv, "--meta", fixture.meta, "--out", out], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { strategyLabResultIndex?: { path: string; runCount: number } };
  assert.ok(parsed.strategyLabResultIndex);
  assert.ok(parsed.strategyLabResultIndex.path.endsWith("strategy_lab_result_index.json"));
  assert.equal(existsSync(parsed.strategyLabResultIndex.path), true);
});
