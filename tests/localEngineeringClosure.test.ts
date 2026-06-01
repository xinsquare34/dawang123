import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildLocalEngineeringClosureReport, writeLocalEngineeringClosureReport } from "../src/lib/localEngineeringClosure.ts";

test("local engineering closure detects package scripts", () => {
  const root = mkdtempSync(join(tmpdir(), "local-closure-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { dev: "next dev", build: "next build", typecheck: "tsc --noEmit", test: "node --test tests/*.test.ts", "audit:safety": "node scripts/audit-safety.mjs", "audit:research": "node scripts/audit-research.mjs" } }));
  const report = buildLocalEngineeringClosureReport(root);
  assert.equal(report.packageJsonExists, true);
  assert.equal(report.scripts.build, true);
});

test("local engineering closure blocks missing package json", () => {
  const root = mkdtempSync(join(tmpdir(), "local-closure-missing-"));
  const report = buildLocalEngineeringClosureReport(root);
  assert.ok(report.blockingReasons.includes("package_json_missing"));
});

test("local engineering closure recognizes next build artifact", () => {
  const root = mkdtempSync(join(tmpdir(), "local-closure-next-"));
  mkdirSync(join(root, ".next"), { recursive: true });
  writeFileSync(join(root, ".next", "BUILD_ID"), "build");
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { dev: "next dev", build: "next build", typecheck: "tsc --noEmit" } }));
  const report = buildLocalEngineeringClosureReport(root);
  assert.equal(report.nextBuildArtifactExists, true);
});

test("local engineering closure writer persists no live boundary", () => {
  const root = mkdtempSync(join(tmpdir(), "local-closure-write-"));
  const out = join(root, "report.json");
  writeLocalEngineeringClosureReport(buildLocalEngineeringClosureReport(root), out);
  const parsed = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(parsed.noLiveExecution, true);
});
