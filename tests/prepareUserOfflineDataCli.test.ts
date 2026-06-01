import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parsePrepareUserOfflineDataArgs } from "../src/lib/cliArgs.ts";

test("prepare user offline data parser accepts required options", () => {
  const args = parsePrepareUserOfflineDataArgs(["--input", "BTCUSDT_5m.csv", "--symbol", "BTCUSDT", "--timeframe", "5m", "--exchange", "user_exchange", "--out", "data/user_offline"]);
  assert.equal(args.input, "BTCUSDT_5m.csv");
  assert.equal(args.symbol, "BTCUSDT");
  assert.equal(args.timeframe, "5m");
  assert.equal(args.previewRows, 5);
  assert.equal(args.writeMeta, true);
});

test("prepare user offline data CLI blocks invalid CSV", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-prep-cli-"));
  const input = join(dir, "bad.csv");
  writeFileSync(input, "timestamp,open,high,low,volume\n1,1,1,1,1\n");
  assert.throws(() => execFileSync("node", ["scripts/prepare-user-offline-data.mjs", "--input", input, "--symbol", "BTCUSDT", "--timeframe", "5m", "--out", join(dir, "out")], { cwd: process.cwd(), stdio: "pipe" }));
});

test("prepare user offline data CLI writes normalized CSV and meta", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-prep-cli-"));
  const input = join(dir, "BTCUSDT_5m.csv");
  const out = join(dir, "out");
  writeFileSync(input, "openTime,o,h,l,c,v\n1700000000000,1,2,0.5,1.5,100\n");
  const output = execFileSync("node", ["scripts/prepare-user-offline-data.mjs", "--input", input, "--symbol", "BTCUSDT", "--timeframe", "5m", "--exchange", "user_exchange", "--out", out], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { status: string; csvOutPath: string; metaOutPath: string };
  assert.equal(parsed.status, "PASS");
  assert.equal(existsSync(parsed.csvOutPath), true);
  assert.equal(existsSync(parsed.metaOutPath), true);
  assert.match(readFileSync(parsed.csvOutPath, "utf8"), /^timestamp,open,high,low,close,volume/m);
});

test("prepare user offline data parser accepts Phase 13 flags", () => {
  const args = parsePrepareUserOfflineDataArgs(["--input", "BTCUSDT_5m.csv", "--dry-run", "--overwrite", "true", "--preview-rows", "3", "--write-meta", "false", "--strict", "false"]);
  assert.equal(args.dryRun, true);
  assert.equal(args.overwrite, true);
  assert.equal(args.previewRows, 3);
  assert.equal(args.writeMeta, false);
  assert.equal(args.strict, false);
});

test("prepare user offline data CLI supports dry run without writing output", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-prep-cli-"));
  const input = join(dir, "BTCUSDT_5m.csv");
  const out = join(dir, "out");
  writeFileSync(input, "openTime,o,h,l,c,v\n1700000000000,1,2,0.5,1.5,100\n");
  const output = execFileSync("node", ["scripts/prepare-user-offline-data.mjs", "--input", input, "--symbol", "BTCUSDT", "--timeframe", "5m", "--out", out, "--dry-run"], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { status: string; wroteCsv: boolean; csvOutPath: string };
  assert.equal(parsed.status, "DRY_RUN");
  assert.equal(parsed.wroteCsv, false);
  assert.equal(existsSync(parsed.csvOutPath), false);
});

test("prepare user offline data CLI refuses overwrite by default", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-prep-cli-"));
  const input = join(dir, "BTCUSDT_5m.csv");
  const out = join(dir, "out");
  writeFileSync(input, "openTime,o,h,l,c,v\n1700000000000,1,2,0.5,1.5,100\n");
  execFileSync("node", ["scripts/prepare-user-offline-data.mjs", "--input", input, "--symbol", "BTCUSDT", "--timeframe", "5m", "--exchange", "user_exchange", "--out", out], { cwd: process.cwd(), encoding: "utf8" });
  assert.throws(() => execFileSync("node", ["scripts/prepare-user-offline-data.mjs", "--input", input, "--symbol", "BTCUSDT", "--timeframe", "5m", "--exchange", "user_exchange", "--out", out], { cwd: process.cwd(), stdio: "pipe" }));
});

test("prepare user offline data CLI outputs next Strategy Lab command", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-prep-cli-"));
  const input = join(dir, "BTCUSDT_5m.csv");
  writeFileSync(input, "openTime,o,h,l,c,v\n1700000000000,1,2,0.5,1.5,100\n");
  const output = execFileSync("node", ["scripts/prepare-user-offline-data.mjs", "--input", input, "--symbol", "BTCUSDT", "--timeframe", "5m", "--out", join(dir, "out")], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { nextCommand: string };
  assert.match(parsed.nextCommand, /run-single-strategy-lab/);
});
