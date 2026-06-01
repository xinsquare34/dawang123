import test from "node:test";
import assert from "node:assert/strict";
import { createHedgeCandidate, rerankHedgeCandidatesFromReplay } from "../src/lib/hedgeCandidateRanking.ts";

const metrics = { hedgeCycleCount: 1, closedCycleCount: 1, winningCycleCount: 1, losingCycleCount: 0, breakevenCycleCount: 0, hedgeCycleWinRate: 1, hedgeCycleAvgWinNet: 1, hedgeCycleAvgLossNet: 0, hedgeCycleWinLossRatioNet: null, hedgeCycleProfitFactorGross: null, hedgeCycleProfitFactorNet: 2, hedgeCycleExpectancyGross: 1, hedgeCycleExpectancyNet: 1, hedgeCycleMaxDrawdown: 0, hedgeCycleCostDragPct: 0.1, hedgeCycleRebateDependencyPct: 0.1, hedgeCycleTurnoverToNetProfitRatio: 10, verdict: "pass" as const, warnings: [] };

function candidate() {
  return createHedgeCandidate({ candidateId: "c", hedgeCycleIds: ["h"], datasetVersionIds: ["d1", "d2"], dualAccountReplayPresent: true, humanReviewPresent: false, scoreInput: { metrics, combinedDrawdown: 1, hedgeRatioDeviation: 0.1, netExposurePct: 0.1, legMismatchRisk: "low", rebateDependencyPct: 0.1, executionMismatchCostPct: 0.01, costDragPct: 0.1, failureCount: 0 } });
}

test("hedge reranking keeps hedge cycle primary metric", () => {
  assert.equal(rerankHedgeCandidatesFromReplay([candidate()], true).topCandidate?.primaryMetric, "hedge_cycle");
});

test("hedge reranking warns when stale marker is missing", () => {
  assert.ok(rerankHedgeCandidatesFromReplay([candidate()], false).warnings.includes("stale_legacy_metrics_missing"));
});

test("hedge reranking reports candidate count", () => {
  assert.equal(rerankHedgeCandidatesFromReplay([candidate()], true).candidateCount, 1);
});

test("hedge reranking sorts candidates", () => {
  assert.equal(rerankHedgeCandidatesFromReplay([candidate(), { ...candidate(), candidateId: "c2", score: { ...candidate().score, totalScore: 1 } }], true).topCandidate?.candidateId, "c");
});

test("hedge reranking can be warning due human review missing", () => {
  assert.equal(rerankHedgeCandidatesFromReplay([candidate()], true).verdict, "warning");
});
