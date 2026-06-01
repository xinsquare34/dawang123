import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("batch prep CLI prepares multiple local CSV files", () => {
  const inputDir = mkdtempSync(join(tmpdir(), "hermes-batch-prep-in-"));
  const out = mkdtempSync(join(tmpdir(), "hermes-batch-prep-out-"));
  writeFileSync(join(inputDir, "BTCUSDT_5m.csv"), "openTime,o,h,l,c,v\n1700000000000,1,2,0.5,1.5,100\n");
  writeFileSync(join(inputDir, "ETHUSDT_15m.csv"), "timestamp,open,high,low,close,volume\n1700000000000,1,2,0.5,1.5,100\n");
  const output = execFileSync("node", ["scripts/prepare-user-offline-batch.mjs", "--input-dir", inputDir, "--out", out, "--exchange", "user_exchange"], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { preparedCount: number; outputFiles: string[] };
  assert.equal(parsed.preparedCount, 2);
  assert.equal(parsed.outputFiles.every((path) => existsSync(path)), true);
});

test("batch prep CLI does not overwrite by default", () => {
  const inputDir = mkdtempSync(join(tmpdir(), "hermes-batch-prep-in-"));
  const out = mkdtempSync(join(tmpdir(), "hermes-batch-prep-out-"));
  writeFileSync(join(inputDir, "BTCUSDT_5m.csv"), "timestamp,open,high,low,close,volume\n1700000000000,1,2,0.5,1.5,100\n");
  execFileSync("node", ["scripts/prepare-user-offline-batch.mjs", "--input-dir", inputDir, "--out", out, "--exchange", "user_exchange"], { cwd: process.cwd(), encoding: "utf8" });
  const output = execFileSync("node", ["scripts/prepare-user-offline-batch.mjs", "--input-dir", inputDir, "--out", out, "--exchange", "user_exchange"], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { blockedCount: number; warnings: string[] };
  assert.equal(parsed.blockedCount, 1);
  assert.ok(parsed.warnings.some((warning) => warning.includes("output_exists")));
});

test("batch prep CLI reports invalid files without writing them", () => {
  const inputDir = mkdtempSync(join(tmpdir(), "hermes-batch-prep-in-"));
  const out = mkdtempSync(join(tmpdir(), "hermes-batch-prep-out-"));
  writeFileSync(join(inputDir, "BAD_5m.csv"), "timestamp,open,high,low,volume\n1,1,1,1,1\n");
  const output = execFileSync("node", ["scripts/prepare-user-offline-batch.mjs", "--input-dir", inputDir, "--out", out], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { preparedCount: number; blockedCount: number };
  assert.equal(parsed.preparedCount, 0);
  assert.equal(parsed.blockedCount, 1);
});
