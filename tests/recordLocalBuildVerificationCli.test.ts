import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseRecordLocalBuildVerificationArgs } from "../src/lib/cliArgs.ts";

test("record local build verification parser accepts status fields", () => {
  const args = parseRecordLocalBuildVerificationArgs(["--npmInstall", "pass", "--typecheck", "pass", "--build", "fail", "--devServer", "not_run", "--url", "http://localhost:3000"]);
  assert.equal(args.npmInstallStatus, "pass");
  assert.equal(args.buildStatus, "fail");
  assert.equal(args.devServerUrl, "http://localhost:3000");
});

test("record local build verification CLI records pass status", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-build-cli-"));
  const store = join(dir, "local_build_verification.json");
  const output = execFileSync("node", ["scripts/record-local-build-verification.mjs", "--npmInstall", "pass", "--typecheck", "pass", "--build", "pass", "--devServer", "pass", "--url", "http://localhost:3000", "--out", store], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { status: string };
  const saved = JSON.parse(readFileSync(store, "utf8")) as { records: Array<{ finalVerdict: string }> };
  assert.equal(parsed.status, "PASS");
  assert.equal(saved.records[0]?.finalVerdict, "pass");
});

test("record local build verification CLI records failure without claiming verification", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-build-cli-"));
  const store = join(dir, "local_build_verification.json");
  const output = execFileSync("node", ["scripts/record-local-build-verification.mjs", "--npmInstall", "pass", "--typecheck", "fail", "--build", "not_run", "--devServer", "not_run", "--error", "type error", "--out", store], { cwd: process.cwd(), encoding: "utf8" });
  const parsed = JSON.parse(output) as { status: string; uiReadiness: string };
  assert.equal(parsed.status, "FAIL");
  assert.equal(parsed.uiReadiness, "incomplete");
});
