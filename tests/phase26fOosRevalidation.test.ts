import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase26FOosRevalidationReport, generatePhase26FOosRevalidationDossier, writePhase26FOosRevalidationArtifacts } from "../src/lib/phase26fOosRevalidation.ts";

test("phase26f validates v4.3 artifacts", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.equal(report.phase, "26-F");
  assert.equal(report.sourceStrategyVersion, "btc_eth_relative_value_hedge_v4_3");
  assert.equal(report.noLiveExecution, true);
});

test("phase26f keeps fixed train and test months", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.deepEqual(report.trainMonths, ["2025-11", "2025-12", "2026-01"]);
  assert.deepEqual(report.testMonths, ["2026-02", "2026-03", "2026-04"]);
});

test("phase26f observes OOS cycles after v4.3 repair", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.equal(report.oosChecks.hasOosCycles, true);
  assert.equal(report.oosChecks.testNetWithoutRebatePositive, true);
});

test("phase26f requires enough walk-forward windows", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.equal(report.oosChecks.walkForwardHasEnoughWindows, true);
});

test("phase26f keeps rebate and churn below high", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.equal(report.oosChecks.rebateDependencyNotHigh, true);
  assert.equal(report.oosChecks.churnNotHigh, true);
});

test("phase26f may allow Phase 27 only when verdict is pass or observe_only", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.equal(report.allowPhase27, report.verdict === "pass" || report.verdict === "observe_only");
});

test("phase26f audits profit factor loss denominator separately", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.equal(typeof report.audits.profitFactorLossDenominatorObserved, "boolean");
});

test("phase26f dossier contains no live notice", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.ok(generatePhase26FOosRevalidationDossier(report).includes("No Live Execution"));
});

test("phase26f writer saves artifacts", () => {
  const report = writePhase26FOosRevalidationArtifacts();
  assert.equal(report.noLiveExecution, true);
});

test("phase26f next actions keep testnet and live forbidden", () => {
  const report = buildPhase26FOosRevalidationReport();
  assert.ok(report.nextRequiredActions.includes("keep_testnet_and_live_forbidden"));
});
