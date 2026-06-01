export interface HedgeRebalanceDecision {
  currentHedgeRatio: number;
  targetHedgeRatio: number;
  currentNetExposurePct: number;
  rebalanceNeeded: boolean;
  rebalanceAction: "none" | "reduce_long_leg" | "reduce_short_leg" | "add_protection_leg" | "close_both_simulated" | "blocked";
  estimatedRebalanceCost: number;
  verdict: "pass" | "observe_only" | "blocked";
  reasons: string[];
}

export function evaluateHedgeRebalance(input: {
  currentHedgeRatio: number;
  targetHedgeRatio?: number;
  currentNetExposurePct: number;
  estimatedRebalanceCost: number;
  expectedRemainingEdge: number;
}): HedgeRebalanceDecision {
  const targetHedgeRatio = input.targetHedgeRatio ?? 1;
  const deviation = Math.abs(input.currentHedgeRatio - targetHedgeRatio);
  const rebalanceNeeded = deviation > 0.12 || input.currentNetExposurePct > 0.2;
  const costTooHigh = input.estimatedRebalanceCost > input.expectedRemainingEdge * 0.5;
  const reasons = [
    ...(rebalanceNeeded ? ["hedge_ratio_or_net_exposure_drift"] : []),
    ...(input.currentNetExposurePct > 0.35 ? ["net_exposure_blocked"] : []),
    ...(input.currentHedgeRatio < 0.6 || input.currentHedgeRatio > 1.5 ? ["hedge_ratio_blocked"] : []),
    ...(costTooHigh ? ["rebalance_cost_too_high"] : [])
  ];
  const rebalanceAction: HedgeRebalanceDecision["rebalanceAction"] =
    input.currentNetExposurePct > 0.35 || input.currentHedgeRatio < 0.6 || input.currentHedgeRatio > 1.5 ? "blocked"
      : costTooHigh ? "none"
        : !rebalanceNeeded ? "none"
          : input.currentHedgeRatio < targetHedgeRatio ? "add_protection_leg"
            : input.currentNetExposurePct > 0.2 ? "reduce_long_leg"
              : "reduce_short_leg";
  return {
    currentHedgeRatio: input.currentHedgeRatio,
    targetHedgeRatio,
    currentNetExposurePct: input.currentNetExposurePct,
    rebalanceNeeded,
    rebalanceAction,
    estimatedRebalanceCost: input.estimatedRebalanceCost,
    verdict: rebalanceAction === "blocked" ? "blocked" : costTooHigh ? "observe_only" : "pass",
    reasons
  };
}
