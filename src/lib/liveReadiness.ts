import type { DataQualityReport, LiveReadinessScore, PerformanceReport, PermutationResult } from "./types.ts";

function clampScore(value: number, max: number): number {
  return Math.max(0, Math.min(max, value));
}

export function calculateLiveReadinessScore(input: {
  dataQuality: DataQualityReport;
  backtest: PerformanceReport;
  outOfSampleScore: number;
  permutation: PermutationResult;
  paperReplayStability: number;
  humanReviewComplete: boolean;
}): LiveReadinessScore {
  if (input.backtest.safety.blocked) {
    return {
      score: 0,
      grade: "forbidden",
      components: {
        dataQuality: 0,
        backtestStability: 0,
        outOfSampleResult: 0,
        permutationTest: 0,
        costAfterSlippage: 0,
        drawdownControl: 0,
        rebateDependencyLow: 0,
        paperReplayStability: 0,
        humanReview: 0
      },
      reasons: ["safety boundary blocked"],
      canExecuteLive: false
    };
  }
  const components = {
    dataQuality: clampScore((input.dataQuality.dataCompletenessScore / 100) * 15, 15),
    backtestStability: clampScore(input.backtest.profitFactor >= 1.2 && input.backtest.tradeCount >= 50 ? 15 : input.backtest.profitFactor * 6, 15),
    outOfSampleResult: clampScore(input.outOfSampleScore * 15, 15),
    permutationTest: input.permutation.pValue <= 0.01 ? 10 : input.permutation.pValue <= 0.05 ? 6 : 0,
    costAfterSlippage: input.backtest.netReturnAfterSlippage > 0 ? 10 : 0,
    drawdownControl: clampScore((1 - input.backtest.maxDrawdown / 0.2) * 10, 10),
    rebateDependencyLow: input.backtest.rebateDependencyScore <= 0.25 ? 10 : input.backtest.rebateDependencyScore <= 0.5 ? 4 : 0,
    paperReplayStability: clampScore(input.paperReplayStability * 10, 10),
    humanReview: input.humanReviewComplete ? 5 : 0
  };
  const score = Math.round(Object.values(components).reduce((sum, value) => sum + value, 0) * 100) / 100;
  const reasons: string[] = [];
  if (score < 60) reasons.push("below minimum live readiness threshold");
  if (input.backtest.safety.blocked) reasons.push("safety boundary blocked");
  if (input.backtest.rebateDependencyScore > 0.5) reasons.push("rebate dependency high");
  if (input.backtest.verdict === "reject" || input.backtest.verdict === "reject_for_live") reasons.push(`backtest verdict ${input.backtest.verdict}`);
  const grade =
    score < 60
      ? "forbidden"
      : score <= 75
        ? "continue_observation"
        : score <= 85
          ? "paper_dry_run_allowed"
          : score <= 92
            ? "manual_small_test_plan_allowed"
            : "manual_live_test_candidate";
  return {
    score,
    grade,
    components,
    reasons,
    canExecuteLive: false
  };
}

export interface ManualLiveTestPlan {
  strategyName: string;
  maxSingleTradeRiskPct: number;
  maxDailyLossPct: number;
  maxConsecutiveLosses: number;
  requiresHumanConfirm: true;
  killSwitchRequired: true;
  realExecutionCodeIncluded: false;
  apiKeyRequired: false;
  exchangeConnectionRequired: false;
  status: "plan_only";
}

export function createManualLiveTestPlan(strategyName: string, readiness: LiveReadinessScore): ManualLiveTestPlan {
  const allowedForPlan = readiness.score >= 85 && !readiness.canExecuteLive;
  return {
    strategyName,
    maxSingleTradeRiskPct: allowedForPlan ? 0.25 : 0,
    maxDailyLossPct: allowedForPlan ? 0.5 : 0,
    maxConsecutiveLosses: allowedForPlan ? 2 : 0,
    requiresHumanConfirm: true,
    killSwitchRequired: true,
    realExecutionCodeIncluded: false,
    apiKeyRequired: false,
    exchangeConnectionRequired: false,
    status: "plan_only"
  };
}
