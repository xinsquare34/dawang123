import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildLocalBuildClosureChecklist, buildLocalBuildClosureChecklistFromPath, summarizeLocalBuildClosureChecklist } from "../src/lib/localBuildClosureChecklist.ts";

test("local build closure is incomplete without a record", () => {
  const report = buildLocalBuildClosureChecklist({ record: null });
  assert.equal(report.uiReadiness, "incomplete");
  assert.ok(report.warnings.includes("local_build_verification_missing"));
});

test("local build closure marks user pass as verified by user report", () => {
  const report = buildLocalBuildClosureChecklist({ record: {
    id: "r1",
    createdAt: "2026-05-23T00:00:00.000Z",
    nodeVersion: "v24.14.0",
    npmVersion: "10.0.0",
    npmInstallStatus: "pass",
    typecheckStatus: "pass",
    buildStatus: "pass",
    devServerStatus: "pass",
    devServerUrl: "http://localhost:3000",
    userScreenshotRequired: true,
    userReportedErrors: [],
    finalVerdict: "pass",
    notes: []
  } });
  assert.equal(report.frontendVerifiedByUser, true);
  assert.equal(report.uiReadiness, "verified_by_user_report");
});

test("local build closure keeps partial build incomplete", () => {
  const report = buildLocalBuildClosureChecklist({ record: {
    id: "r2",
    createdAt: "2026-05-23T00:00:00.000Z",
    nodeVersion: "v24.14.0",
    npmVersion: "10.0.0",
    npmInstallStatus: "pass",
    typecheckStatus: "pass",
    buildStatus: "pass",
    devServerStatus: "not_run",
    devServerUrl: "",
    userScreenshotRequired: true,
    userReportedErrors: [],
    finalVerdict: "partial",
    notes: []
  } });
  assert.equal(report.uiReadiness, "incomplete");
});

test("local build closure can load latest record from path", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-build-closure-"));
  const path = join(dir, "local_build_verification.json");
  writeFileSync(path, JSON.stringify({ records: [{ id: "r", createdAt: "x", nodeVersion: "v", npmVersion: "n", npmInstallStatus: "pass", typecheckStatus: "pass", buildStatus: "pass", devServerStatus: "pass", devServerUrl: "u", userScreenshotRequired: true, userReportedErrors: [], finalVerdict: "pass", notes: [] }] }));
  assert.equal(buildLocalBuildClosureChecklistFromPath(path).frontendVerifiedByUser, true);
});

test("local build closure summary names incomplete readiness", () => {
  assert.match(summarizeLocalBuildClosureChecklist(buildLocalBuildClosureChecklist({ record: null })), /incomplete/);
});
