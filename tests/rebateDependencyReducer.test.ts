import test from "node:test";
import assert from "node:assert/strict";
import { reduceRebateDependency } from "../src/lib/rebateDependencyReducer.ts";

test("rebate reducer lowers high trade frequency", () => {
  const result = reduceRebateDependency({ candidateId: "c1", dependencyLevel: "high", tradeFrequency: 100, minEdgeThreshold: 0.001, rebateContributionPct: 0.4, turnoverToNetProfitRatio: 500, noRebateNetPnl: 10 });
  assert.equal(result.reducedTradeFrequency, 50);
});

test("rebate reducer raises min edge threshold", () => {
  const result = reduceRebateDependency({ candidateId: "c1", dependencyLevel: "high", tradeFrequency: 100, minEdgeThreshold: 0.001, rebateContributionPct: 0.4, turnoverToNetProfitRatio: 500, noRebateNetPnl: 10 });
  assert.ok(result.minEdgeThresholdRaised > 0.001);
});

test("rebate reducer blocks extreme contribution", () => {
  const result = reduceRebateDependency({ candidateId: "c1", dependencyLevel: "extreme", tradeFrequency: 100, minEdgeThreshold: 0.001, rebateContributionPct: 0.8, turnoverToNetProfitRatio: 2000, noRebateNetPnl: -10 });
  assert.equal(result.verdict, "blocked");
});

test("rebate reducer can pass low dependency", () => {
  const result = reduceRebateDependency({ candidateId: "c1", dependencyLevel: "low", tradeFrequency: 20, minEdgeThreshold: 0.001, rebateContributionPct: 0.1, turnoverToNetProfitRatio: 100, noRebateNetPnl: 5 });
  assert.equal(result.verdict, "pass");
});

test("rebate reducer reports churn risk reduction", () => {
  const result = reduceRebateDependency({ candidateId: "c1", dependencyLevel: "high", tradeFrequency: 100, minEdgeThreshold: 0.001, rebateContributionPct: 0.4, turnoverToNetProfitRatio: 1500, noRebateNetPnl: 5 });
  assert.equal(result.churnRiskReduced, true);
});
