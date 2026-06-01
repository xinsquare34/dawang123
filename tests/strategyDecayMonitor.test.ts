import test from "node:test";
import assert from "node:assert/strict";
import { compareRecentVsReference, detectCostDrift, detectDrawdownExpansion, detectExpectancyDecay, detectTradeFrequencyAnomaly, detectWinRateDecay, summarizeDecay } from "../src/lib/strategyDecayMonitor.ts";

const reference = { winRate: 0.55, expectancy: 0.01, maxDrawdown: 0.1, tradeFrequency: 10, avgCost: 0.001, avgSlippage: 0.001 };

test("strategy decay detects win rate decay", () => {
  assert.equal(detectWinRateDecay(reference, { ...reference, winRate: 0.4 }), true);
});

test("strategy decay detects expectancy degradation", () => {
  assert.equal(detectExpectancyDecay(reference, { ...reference, expectancy: -0.001 }), "degraded");
});

test("strategy decay detects drawdown and cost drift", () => {
  assert.equal(detectDrawdownExpansion(reference, { ...reference, maxDrawdown: 0.25 }), true);
  assert.equal(detectCostDrift(reference, { ...reference, avgCost: 0.002 }), true);
});

test("strategy decay detects trade frequency anomaly", () => {
  assert.equal(detectTradeFrequencyAnomaly(reference, { ...reference, tradeFrequency: 20 }), true);
});

test("strategy decay summarizes review-only status", () => {
  const report = compareRecentVsReference({ strategyName: "s", strategyVersionId: "v", referencePeriod: "a", recentPeriod: "b", referenceMetrics: reference, recentMetrics: { ...reference, expectancy: -0.001, maxDrawdown: 0.31 } });
  assert.equal(report.decayStatus, "severe_decay");
  assert.match(summarizeDecay(report), /severe_decay/);
});
