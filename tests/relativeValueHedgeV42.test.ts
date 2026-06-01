import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42, generateRelativeValueHedgeV42Dossier, runRelativeValueHedgeV42, writeRelativeValueHedgeV42Dossier } from "../src/lib/relativeValueHedgeV42.ts";

test("v4.2 policy defines cycle-level rebate and churn caps", () => {
  assert.ok(DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42.maxCycleRebateDependencyPct < 0.75);
  assert.ok(DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42.maxCycleTurnoverToNetPnlRatio <= 530);
});

test("v4.2 runs from v4.1 source and remains research only", () => {
  const report = runRelativeValueHedgeV42();
  assert.equal(report.strategyVersion, "btc_eth_relative_value_hedge_v4_2");
  assert.equal(report.sourceStrategyVersion, "btc_eth_relative_value_hedge_v4_1");
  assert.equal(report.noLiveExecution, true);
});

test("v4.2 rejects at least one high rebate or churn cycle", () => {
  const report = runRelativeValueHedgeV42();
  assert.ok(report.rejectedCycleCount > 0);
  assert.ok(report.cycleReviews.some((review) => !review.accepted));
});

test("v4.2 keeps accepted cycles as HedgeCycle primary records", () => {
  const report = runRelativeValueHedgeV42();
  assert.equal(report.acceptedPrimaryCycles.length, report.primarySummary.cycleCount);
  assert.ok(report.acceptedPrimaryCycles.every((cycle) => cycle.strategyVersionId === "btc_eth_relative_value_hedge_v4_1"));
});

test("v4.2 improves aggregate rebate dependency below high", () => {
  const report = runRelativeValueHedgeV42();
  assert.notEqual(report.primarySummary.rebateDependency, "high");
  assert.notEqual(report.primarySummary.rebateDependency, "extreme");
});

test("v4.2 improves churn below high", () => {
  const report = runRelativeValueHedgeV42();
  assert.notEqual(report.primarySummary.churnRisk, "high");
  assert.notEqual(report.primarySummary.churnRisk, "extreme");
});

test("v4.2 preserves no-rebate positive net", () => {
  const report = runRelativeValueHedgeV42();
  assert.ok(report.primarySummary.netWithoutRebate > 0);
});

test("v4.2 records rejected cycles as no-trade decisions", () => {
  const report = runRelativeValueHedgeV42();
  assert.ok(report.noTradeDecisions.some((decision) => decision.reason === "rebate_dependency_high" || decision.reason === "cost_buffer_not_met"));
});

test("v4.2 dossier contains no live execution notice", () => {
  const report = runRelativeValueHedgeV42();
  assert.ok(generateRelativeValueHedgeV42Dossier(report).includes("No Live Execution"));
});

test("v4.2 writes dossier files", () => {
  const report = runRelativeValueHedgeV42();
  writeRelativeValueHedgeV42Dossier(report);
  assert.equal(report.noLiveExecution, true);
});
