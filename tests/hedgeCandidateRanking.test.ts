import test from "node:test";
import assert from "node:assert/strict";
import { createHedgeCandidate, rankHedgeCandidates, summarizeHedgeCandidateRanking } from "../src/lib/hedgeCandidateRanking.ts";
import { computeHedgeCycleMetrics } from "../src/lib/hedgeCycleMetrics.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

const metrics = computeHedgeCycleMetrics([createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 102, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } })]);

function candidate(overrides = {}) {
  return createHedgeCandidate({ candidateId: "h1", hedgeCycleIds: ["c1"], datasetVersionIds: ["d1", "d2"], dualAccountReplayPresent: true, humanReviewPresent: true, scoreInput: { metrics, combinedDrawdown: 1, hedgeRatioDeviation: 0.05, netExposurePct: 0.05, legMismatchRisk: "low", rebateDependencyPct: 0.1, executionMismatchCostPct: 0.01, costDragPct: 0.1, failureCount: 0 }, ...overrides });
}

test("hedge candidate ranking uses hedge cycle primary metric", () => {
  assert.equal(candidate().primaryMetric, "hedge_cycle");
});

test("hedge candidate ranking rejects missing metrics", () => {
  assert.equal(candidate({ hedgeCycleIds: [], scoreInput: { metrics: null, combinedDrawdown: 1, hedgeRatioDeviation: 0.05, netExposurePct: 0.05, legMismatchRisk: "low", rebateDependencyPct: 0.1, executionMismatchCostPct: 0.01, costDragPct: 0.1, failureCount: 0 } }).verdict, "reject");
});

test("hedge candidate ranking downgrades high rebate dependency", () => {
  assert.equal(candidate({ scoreInput: { metrics, combinedDrawdown: 1, hedgeRatioDeviation: 0.05, netExposurePct: 0.05, legMismatchRisk: "low", rebateDependencyPct: 0.8, executionMismatchCostPct: 0.01, costDragPct: 0.1, failureCount: 0 } }).verdict, "research_only");
});

test("hedge candidate ranking requires dual account replay for paper candidate", () => {
  assert.equal(candidate({ dualAccountReplayPresent: false }).verdict, "observe_only");
});

test("hedge candidate ranking summarizes rebate and mismatch downgrades", () => {
  const summary = summarizeHedgeCandidateRanking(rankHedgeCandidates([candidate(), candidate({ scoreInput: { metrics, combinedDrawdown: 1, hedgeRatioDeviation: 0.05, netExposurePct: 0.05, legMismatchRisk: "high", rebateDependencyPct: 0.1, executionMismatchCostPct: 0.01, costDragPct: 0.1, failureCount: 0 } })]));
  assert.equal(summary.staleSingleLegPrimaryBlocked, true);
  assert.equal(summary.mismatchBlocked, 1);
});
