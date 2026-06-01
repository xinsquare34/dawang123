import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_RELATIVE_VALUE_HEDGE_V43_POLICY, generateRelativeValueHedgeV43Dossier, runRelativeValueHedgeV43, writeRelativeValueHedgeV43Dossier } from "../src/lib/relativeValueHedgeV43.ts";

test("v4.3 keeps v4.2 rebate and churn gates intact", () => {
  assert.equal(DEFAULT_RELATIVE_VALUE_HEDGE_V43_POLICY.maxCycleRebateDependencyPct, 0.65);
  assert.equal(DEFAULT_RELATIVE_VALUE_HEDGE_V43_POLICY.maxCycleTurnoverToNetPnlRatio, 530);
});

test("v4.3 applies a full six-month scan instead of the truncated v4.1 window", () => {
  const report = runRelativeValueHedgeV43();
  assert.equal(report.failureAttribution.fullScanApplied, true);
  assert.equal(report.failureAttribution.noRebateGateLowered, false);
  assert.equal(report.failureAttribution.rebateOrChurnGateRelaxed, false);
});

test("v4.3 builds OOS opportunity diagnostics for every target month", () => {
  const report = runRelativeValueHedgeV43();
  assert.deepEqual(report.oosOpportunityDiagnostics.map((item) => item.month), ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04"]);
});

test("v4.3 can produce accepted OOS cycles without lowering no-rebate rules", () => {
  const report = runRelativeValueHedgeV43();
  assert.ok(report.primarySummary.oosCycleCount >= 1);
  assert.ok(report.primarySummary.oosNetWithoutRebate > 0);
});

test("v4.3 does not let rebate dependency become high", () => {
  const report = runRelativeValueHedgeV43();
  assert.notEqual(report.primarySummary.rebateDependency, "high");
  assert.notEqual(report.primarySummary.rebateDependency, "extreme");
});

test("v4.3 does not let churn become high", () => {
  const report = runRelativeValueHedgeV43();
  assert.notEqual(report.primarySummary.churnRisk, "high");
  assert.notEqual(report.primarySummary.churnRisk, "extreme");
});

test("v4.3 keeps failed breakout hard blocked", () => {
  const report = runRelativeValueHedgeV43();
  assert.equal(report.gateChecks.failedBreakoutHardBlocked, true);
});

test("v4.3 only allows Phase 26-F when all gate checks pass", () => {
  const report = runRelativeValueHedgeV43();
  assert.equal(report.allowPhase26F, Object.values(report.gateChecks).every(Boolean));
});

test("v4.3 dossier contains no live execution notice", () => {
  const report = runRelativeValueHedgeV43();
  assert.ok(generateRelativeValueHedgeV43Dossier(report).includes("No Live Execution"));
});

test("v4.3 writes report and dossier artifacts", () => {
  const report = runRelativeValueHedgeV43();
  writeRelativeValueHedgeV43Dossier(report);
  assert.equal(report.noLiveExecution, true);
});
