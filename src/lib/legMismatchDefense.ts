export interface LegMismatchDefenseDecision {
  mismatchType: "none" | "missing_long" | "missing_short" | "long_delay" | "short_delay" | "partial_mismatch" | "hedge_break";
  severity: "low" | "medium" | "high" | "critical";
  maxAllowedMismatchBars: number;
  estimatedMismatchCost: number;
  defenseAction: "wait_short" | "rebalance_simulated" | "close_one_leg_simulated" | "close_both_simulated" | "block_candidate";
  verdict: "pass" | "warning" | "blocked";
  reasons: string[];
}

export function evaluateLegMismatchDefense(input: {
  mismatchType: LegMismatchDefenseDecision["mismatchType"];
  mismatchBars: number;
  estimatedMismatchCost: number;
  expectedCycleEdge: number;
  oneLegMissing?: boolean;
  maxAllowedMismatchBars?: number;
}): LegMismatchDefenseDecision {
  const maxAllowedMismatchBars = input.maxAllowedMismatchBars ?? 2;
  const costTooHigh = input.estimatedMismatchCost > Math.max(0, input.expectedCycleEdge) * 0.5;
  const severity: LegMismatchDefenseDecision["severity"] =
    input.oneLegMissing || input.mismatchType === "hedge_break" ? "critical"
      : input.mismatchBars > maxAllowedMismatchBars || costTooHigh ? "high"
        : input.mismatchType === "partial_mismatch" ? "medium"
          : "low";
  const reasons = [
    ...(input.oneLegMissing ? ["one_leg_missing"] : []),
    ...(input.mismatchBars > maxAllowedMismatchBars ? ["mismatch_timeout"] : []),
    ...(costTooHigh ? ["mismatch_cost_too_high"] : []),
    ...(input.mismatchType === "hedge_break" ? ["hedge_break"] : [])
  ];
  const defenseAction: LegMismatchDefenseDecision["defenseAction"] =
    severity === "critical" ? "block_candidate"
      : severity === "high" ? "close_both_simulated"
        : input.mismatchType === "missing_short" ? "wait_short"
          : input.mismatchType === "partial_mismatch" ? "rebalance_simulated"
            : "rebalance_simulated";
  return {
    mismatchType: input.mismatchType,
    severity,
    maxAllowedMismatchBars,
    estimatedMismatchCost: input.estimatedMismatchCost,
    defenseAction,
    verdict: severity === "critical" || defenseAction === "block_candidate" ? "blocked" : severity === "high" || severity === "medium" ? "warning" : "pass",
    reasons
  };
}
