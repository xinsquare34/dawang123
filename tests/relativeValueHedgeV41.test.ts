import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRelativeValueGateV41, generateRelativeValueHedgeV41Dossier, runRelativeValueHedgeV41, writeRelativeValueHedgeV41Dossier } from "../src/lib/relativeValueHedgeV41.ts";
import type { RelativeValueSignalV4 } from "../src/lib/relativeValueHedgeV4.ts";

function signal(overrides: Partial<RelativeValueSignalV4> = {}): RelativeValueSignalV4 {
  return {
    timestamp: 1,
    timeframe: "15m",
    relativeStrength: 0.02,
    spreadZScore: 2.4,
    volatilityAdjustedSpread: 2,
    rollingBeta: 1,
    rollingCorrelation: 0.72,
    trendQuality: 78,
    btcVolatility: 0.003,
    ethVolatility: 0.003,
    failedBreakoutRisk: 20,
    strongerSymbol: "BTCUSDT",
    weakerSymbol: "ETHUSDT",
    ...overrides
  };
}

test("v4.1 gate allows high-quality 15m no-rebate edge", () => {
  const gate = evaluateRelativeValueGateV41({ signal: signal(), timeframe: "15m" });
  assert.equal(gate.verdict, "allow");
  assert.ok(gate.edgeToCostRatio >= 1.85);
});

test("v4.1 gate blocks failed breakout", () => {
  const gate = evaluateRelativeValueGateV41({ signal: signal({ failedBreakoutRisk: 80 }), timeframe: "15m" });
  assert.equal(gate.verdict, "blocked");
  assert.ok(gate.reasons.includes("failed_breakout_full_no_trade"));
});

test("v4.1 gate treats 5m as diagnostic only", () => {
  const gate = evaluateRelativeValueGateV41({ signal: signal({ timeframe: "5m" }), timeframe: "5m" });
  assert.equal(gate.verdict, "blocked");
  assert.ok(gate.reasons.includes("diagnostic_timeframe_only"));
});

test("v4.1 gate observes weak no-rebate edge", () => {
  const gate = evaluateRelativeValueGateV41({ signal: signal({ spreadZScore: 0.9 }), timeframe: "15m" });
  assert.equal(gate.verdict, "observe_only");
  assert.ok(gate.reasons.includes("no_rebate_edge_buffer_not_met"));
});

test("v4.1 run writes six-month research report from workspace data", () => {
  const report = runRelativeValueHedgeV41();
  assert.equal(report.strategyVersion, "btc_eth_relative_value_hedge_v4_1");
  assert.equal(report.primaryTimeframe, "15m");
  assert.equal(report.noLiveExecution, true);
  assert.ok(report.dataCoverage.targetMonths.includes("2025-11"));
  assert.ok(report.dataCoverage.targetMonths.includes("2026-04"));
});

test("v4.1 keeps 5m diagnostic only", () => {
  const report = runRelativeValueHedgeV41();
  const diagnostic = report.results.find((result) => result.timeframe === "5m");
  assert.equal(diagnostic?.role, "diagnostic_5m");
  assert.equal(diagnostic?.verdict, "diagnostic_only");
});

test("v4.1 primary summary uses HedgeCycle net fields", () => {
  const report = runRelativeValueHedgeV41();
  assert.ok("expectancyNet" in report.primarySummary);
  assert.ok("netWithoutRebate" in report.primarySummary);
  assert.ok("turnoverToNetProfitRatio" in report.primarySummary);
});

test("v4.1 repair checks include rebate and churn gates", () => {
  const report = runRelativeValueHedgeV41();
  assert.equal(typeof report.repairChecks.noRebateNetPositive, "boolean");
  assert.equal(typeof report.repairChecks.churnNotExtreme, "boolean");
});

test("v4.1 dossier keeps no live notice", () => {
  const report = runRelativeValueHedgeV41();
  assert.ok(generateRelativeValueHedgeV41Dossier(report).includes("No Live Execution"));
});

test("v4.1 writes dossier files", () => {
  const report = runRelativeValueHedgeV41();
  writeRelativeValueHedgeV41Dossier(report);
  assert.equal(report.noLiveExecution, true);
});
