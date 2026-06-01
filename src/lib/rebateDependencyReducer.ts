export interface RebateDependencyReducerResult {
  originalCandidateId: string;
  originalDependencyLevel: "low" | "medium" | "high" | "extreme";
  reducedTradeFrequency: number;
  minEdgeThresholdRaised: number;
  churnRiskReduced: boolean;
  noRebateSurvivalImproved: boolean;
  newDependencyLevel: "low" | "medium" | "high" | "extreme";
  verdict: "pass" | "warning" | "blocked";
  blockedReasons: string[];
}

export function reduceRebateDependency(input: {
  candidateId: string;
  dependencyLevel: "low" | "medium" | "high" | "extreme";
  tradeFrequency: number;
  minEdgeThreshold: number;
  rebateContributionPct: number;
  turnoverToNetProfitRatio: number;
  noRebateNetPnl: number;
}): RebateDependencyReducerResult {
  const reducedTradeFrequency = Math.max(0, Math.round(input.tradeFrequency * (input.dependencyLevel === "extreme" ? 0.35 : input.dependencyLevel === "high" ? 0.5 : 0.8)));
  const minEdgeThresholdRaised = input.minEdgeThreshold * (input.dependencyLevel === "extreme" ? 2 : input.dependencyLevel === "high" ? 1.5 : 1.2);
  const churnRiskReduced = input.turnoverToNetProfitRatio > 1000 || input.tradeFrequency > reducedTradeFrequency;
  const noRebateSurvivalImproved = input.noRebateNetPnl >= 0 || minEdgeThresholdRaised > input.minEdgeThreshold;
  const newDependencyLevel: RebateDependencyReducerResult["newDependencyLevel"] =
    input.rebateContributionPct > 0.75 ? "high"
      : input.rebateContributionPct > 0.5 ? "medium"
        : input.rebateContributionPct > 0.25 ? "medium"
          : "low";
  const blockedReasons = [
    ...(input.rebateContributionPct > 0.75 ? ["rebate_contribution_extreme_after_reduction"] : []),
    ...(input.noRebateNetPnl < 0 && input.turnoverToNetProfitRatio > 1500 ? ["no_rebate_negative_and_churn_risk"] : [])
  ];
  return {
    originalCandidateId: input.candidateId,
    originalDependencyLevel: input.dependencyLevel,
    reducedTradeFrequency,
    minEdgeThresholdRaised,
    churnRiskReduced,
    noRebateSurvivalImproved,
    newDependencyLevel,
    verdict: blockedReasons.length > 0 ? "blocked" : newDependencyLevel === "high" ? "warning" : "pass",
    blockedReasons
  };
}
