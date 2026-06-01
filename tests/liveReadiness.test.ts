import test from "node:test";
import assert from "node:assert/strict";
import { calculateLiveReadinessScore, createManualLiveTestPlan } from "../src/lib/liveReadiness.ts";
import { mockBacktestReport, mockDataQuality, mockPermutationResult } from "../src/lib/mockData.ts";
import type { PerformanceReport, PermutationResult } from "../src/lib/types.ts";

test("live readiness score never authorizes live execution", () => {
  const score = calculateLiveReadinessScore({
    dataQuality: mockDataQuality,
    backtest: mockBacktestReport,
    outOfSampleScore: 0.9,
    permutation: mockPermutationResult,
    paperReplayStability: 0.9,
    humanReviewComplete: true
  });
  assert.equal(score.canExecuteLive, false);
  assert.ok(score.score >= 0);
});

test("readiness grade boundaries remain plan-only and non-executing", () => {
  const strongBacktest: PerformanceReport = {
    ...mockBacktestReport,
    profitFactor: 2,
    tradeCount: 80,
    maxDrawdown: 0.05,
    netReturnAfterSlippage: 0.1,
    rebateDependencyScore: 0.1,
    verdict: "pass",
    reasons: []
  };
  const strongPermutation: PermutationResult = { ...mockPermutationResult, pValue: 0.009, verdict: "pass_to_next_validation" };
  const readiness = calculateLiveReadinessScore({
    dataQuality: { ...mockDataQuality, dataCompletenessScore: 100, verdict: "pass" },
    backtest: strongBacktest,
    outOfSampleScore: 1,
    permutation: strongPermutation,
    paperReplayStability: 1,
    humanReviewComplete: true
  });
  assert.equal(readiness.canExecuteLive, false);
  assert.equal(readiness.grade, "manual_live_test_candidate");
  const plan = createManualLiveTestPlan("trend_momentum", readiness);
  assert.equal(plan.status, "plan_only");
  assert.equal(plan.realExecutionCodeIncluded, false);
  assert.equal(plan.apiKeyRequired, false);
  assert.equal(plan.exchangeConnectionRequired, false);
});

test("safety blocked readiness is forced to zero", () => {
  const blocked = calculateLiveReadinessScore({
    dataQuality: mockDataQuality,
    backtest: {
      ...mockBacktestReport,
      safety: {
        ...mockBacktestReport.safety,
        blocked: true,
        status: "SYSTEM BLOCKED",
        message: "SAFETY BOUNDARY VIOLATION",
        violations: ["canSubmitOrderNow expected false but received true"]
      }
    },
    outOfSampleScore: 1,
    permutation: mockPermutationResult,
    paperReplayStability: 1,
    humanReviewComplete: true
  });
  assert.equal(blocked.score, 0);
  assert.equal(blocked.grade, "forbidden");
});
