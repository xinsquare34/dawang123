import test from "node:test";
import assert from "node:assert/strict";
import { evaluateLocalBuildGate } from "../src/lib/localBuildGate.ts";
import type { LocalBuildVerificationRecord } from "../src/lib/localBuildVerification.ts";

function record(overrides: Partial<LocalBuildVerificationRecord> = {}): LocalBuildVerificationRecord {
  return {
    id: "local_build_test",
    createdAt: "2026-05-23T00:00:00.000Z",
    nodeVersion: "v24.14.0",
    npmVersion: "10.0.0",
    npmInstallStatus: "not_run",
    typecheckStatus: "not_run",
    buildStatus: "not_run",
    devServerStatus: "not_run",
    devServerUrl: "",
    userScreenshotRequired: true,
    userReportedErrors: [],
    finalVerdict: "unverified",
    notes: [],
    ...overrides
  };
}

test("local build gate is unverified without record", () => {
  const gate = evaluateLocalBuildGate(null);
  assert.equal(gate.verdict, "unverified");
  assert.equal(gate.frontendBuildVerified, false);
});

test("local build gate verifies only user reported pass", () => {
  const gate = evaluateLocalBuildGate(record({ npmInstallStatus: "pass", typecheckStatus: "pass", buildStatus: "pass", devServerStatus: "pass", finalVerdict: "pass" }));
  assert.equal(gate.verdict, "verified");
  assert.equal(gate.verificationSource, "verified_by_user_report");
});

test("local build gate fails when any step fails", () => {
  const gate = evaluateLocalBuildGate(record({ npmInstallStatus: "pass", typecheckStatus: "fail", finalVerdict: "fail" }));
  assert.equal(gate.verdict, "failed");
  assert.ok(gate.blockingReasons.includes("local_build_step_failed"));
});

test("local build gate marks partial readiness", () => {
  const gate = evaluateLocalBuildGate(record({ npmInstallStatus: "pass", typecheckStatus: "pass" }));
  assert.equal(gate.verdict, "partial");
  assert.ok(gate.warnings.includes("frontend_build_incomplete"));
});
