import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertBuildVerifiedBeforeUiPromotion, createLocalBuildChecklist, listLocalBuildVerificationRecords, summarizeLocalBuildVerification, updateLocalBuildStep } from "../src/lib/localBuildVerification.ts";

function storagePath(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-local-build-")), "local_build_verification.json");
}

test("local build checklist starts unverified", () => {
  const path = storagePath();
  const record = createLocalBuildChecklist({ nodeVersion: "v24.14.0", npmVersion: "missing", storagePath: path });
  assert.equal(record.finalVerdict, "unverified");
  assert.equal(record.userScreenshotRequired, true);
  assert.equal(listLocalBuildVerificationRecords(path).length, 1);
});

test("local build checklist becomes partial after one passing step", () => {
  const path = storagePath();
  const record = createLocalBuildChecklist({ storagePath: path });
  const updated = updateLocalBuildStep({ id: record.id, step: "npmInstallStatus", status: "pass", storagePath: path });
  assert.equal(updated.finalVerdict, "partial");
});

test("local build checklist fails if any step fails", () => {
  const path = storagePath();
  const record = createLocalBuildChecklist({ storagePath: path });
  const updated = updateLocalBuildStep({ id: record.id, step: "buildStatus", status: "fail", userReportedError: "type error", storagePath: path });
  assert.equal(updated.finalVerdict, "fail");
  assert.deepEqual(updated.userReportedErrors, ["type error"]);
});

test("local build checklist passes after install, typecheck, build, and dev pass", () => {
  const path = storagePath();
  let record = createLocalBuildChecklist({ storagePath: path });
  record = updateLocalBuildStep({ id: record.id, step: "npmInstallStatus", status: "pass", storagePath: path });
  record = updateLocalBuildStep({ id: record.id, step: "typecheckStatus", status: "pass", storagePath: path });
  record = updateLocalBuildStep({ id: record.id, step: "buildStatus", status: "pass", storagePath: path });
  record = updateLocalBuildStep({ id: record.id, step: "devServerStatus", status: "pass", devServerUrl: "http://localhost:3000", storagePath: path });
  assert.equal(record.finalVerdict, "pass");
  assert.equal(summarizeLocalBuildVerification(record).frontendBuildVerified, true);
  assert.doesNotThrow(() => assertBuildVerifiedBeforeUiPromotion(record));
});

test("build verification assertion blocks incomplete UI promotion", () => {
  const record = createLocalBuildChecklist({ storagePath: storagePath() });
  assert.throws(() => assertBuildVerifiedBeforeUiPromotion(record), /frontend_ui_readiness_incomplete/);
});

test("local build summary reports missing steps", () => {
  const record = createLocalBuildChecklist({ storagePath: storagePath() });
  const summary = summarizeLocalBuildVerification(record);
  assert.equal(summary.frontendBuildVerified, false);
  assert.ok(summary.missingSteps.includes("build"));
  assert.ok(summary.missingSteps.includes("dev_server"));
});
