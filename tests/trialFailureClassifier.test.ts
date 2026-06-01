import test from "node:test";
import assert from "node:assert/strict";
import { classifyTrialFailure } from "../src/lib/trialFailureClassifier.ts";

test("trial failure classifier detects missing data", () => {
  const report = classifyTrialFailure({ blockingReasons: ["csv_required"] });
  assert.equal(report.category, "data_missing");
  assert.equal(report.blocking, true);
});

test("trial failure classifier detects missing meta", () => {
  const report = classifyTrialFailure({ blockingReasons: ["meta_json_required"] });
  assert.equal(report.category, "meta_missing");
});

test("trial failure classifier detects insufficient rows", () => {
  const report = classifyTrialFailure({ warnings: ["insufficient_history"] });
  assert.equal(report.category, "insufficient_rows");
  assert.equal(report.severity, "warning");
});

test("trial failure classifier detects rebate dependency", () => {
  const report = classifyTrialFailure({ errorText: "rebate_dependency_high" });
  assert.equal(report.category, "rebate_dependency");
  assert.equal(report.severity, "blocked");
});

test("trial failure classifier preserves unknown failures for audit", () => {
  const report = classifyTrialFailure({ errorText: "unexpected stack" });
  assert.equal(report.category, "unknown");
  assert.equal(report.blocking, false);
});
