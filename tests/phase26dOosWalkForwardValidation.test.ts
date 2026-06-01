import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase26DOosWalkForwardReport, generatePhase26DOosWalkForwardDossier, writePhase26DOosWalkForwardArtifacts } from "../src/lib/phase26dOosWalkForwardValidation.ts";

function buildSmallOverfilteredSourceReport() {
  return {
    acceptedPrimaryCycles: [
      { openTime: Date.parse("2026-02-01T00:00:00.000Z"), hedgeCycleNetPnl: 1, hedgeCycleNetWithoutRebate: 0.8 }
    ],
    noTradeDecisions: Array.from({ length: 150 }, (_, index) => ({
      timestamp: Date.parse("2026-02-01T00:00:00.000Z") + index * 60_000
    })),
    noTradeAudit: { noTradeRate: 0.995, verdict: "overfiltered" },
    rejectedCycleCount: 150,
    metrics: { losingCycleCount: 0 }
  } as any;
}

test("phase26d builds OOS report from v4.2 artifacts", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.equal(report.phase, "26-D");
  assert.equal(report.sourceStrategyVersion, "btc_eth_relative_value_hedge_v4_2");
  assert.equal(report.noLiveExecution, true);
});

test("phase26d uses fixed train and test months", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.deepEqual(report.trainMonths, ["2025-11", "2025-12", "2026-01"]);
  assert.deepEqual(report.testMonths, ["2026-02", "2026-03", "2026-04"]);
});

test("phase26d creates six month buckets", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.equal(report.monthBuckets.length, 6);
});

test("phase26d creates rolling windows", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.ok(report.walkForwardWindows.length >= 4);
});

test("phase26d flags missing profit factor loss denominator", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.equal(report.oosChecks.profitFactorLossDenominatorObserved, false);
  assert.ok(report.warnings.includes("phase26d_profit_factor_loss_denominator_missing"));
});

test("phase26d detects selection bias from high no-trade rate", () => {
  const report = buildPhase26DOosWalkForwardReport({ sourceReport: buildSmallOverfilteredSourceReport() });
  assert.equal(report.oosChecks.noTradeNotOverfiltered, false);
  assert.equal(report.selectionBiasAudit.warning, "very_high_no_trade_rate_with_small_accepted_sample");
});

test("phase26d does not automatically pass Phase 27", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.notEqual(report.verdict, "pass");
});

test("phase26d dossier contains no live notice", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.ok(generatePhase26DOosWalkForwardDossier(report).includes("No Live Execution"));
});

test("phase26d writer saves artifacts", () => {
  const report = writePhase26DOosWalkForwardArtifacts();
  assert.equal(report.noLiveExecution, true);
});

test("phase26d next actions keep testnet and live forbidden", () => {
  const report = buildPhase26DOosWalkForwardReport();
  assert.ok(report.nextRequiredActions.includes("keep_testnet_and_live_forbidden"));
});
