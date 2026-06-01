import type { FailedBreakoutRiskScore } from "./failedBreakoutHedgeDefenseV2.ts";
import type { CostPositiveHedgeFilter } from "./costPositiveHedgeFilter.ts";

export type HedgeIntentRepairAction =
  | "wait_retest_before_open"
  | "open_protection_leg_only"
  | "open_small_both_legs"
  | "open_balanced_hedge"
  | "open_directional_with_protection"
  | "reduce_trend_leg_on_failed_breakout"
  | "rebalance_to_neutral"
  | "close_both_on_cycle_loss"
  | "block_rebate_dependent_cycle"
  | "block_cost_negative_cycle"
  | "blocked";

export interface RepairedHedgeIntent {
  hedgeIntentId: string;
  timestamp: number;
  symbol: string;
  timeframe: string;
  action: HedgeIntentRepairAction;
  targetHedgeRatio: number;
  targetNetExposurePct: number;
  expectedCycleEdge: number;
  expectedCombinedCost: number;
  rebateDependencyEstimate: "low" | "medium" | "high" | "extreme";
  executionMismatchRisk: "low" | "medium" | "high";
  riskFlags: string[];
  verdict: "research_only" | "observe_only" | "blocked";
  noLiveExecution: true;
}

export function generateRepairedHedgeIntent(input: {
  timestamp: number;
  symbol: string;
  timeframe: string;
  failedBreakoutRisk: FailedBreakoutRiskScore;
  costFilter: CostPositiveHedgeFilter;
  targetHedgeRatio: number;
  executionMismatchRisk: "low" | "medium" | "high";
  expectedCycleEdge: number;
  expectedCombinedCost: number;
}): RepairedHedgeIntent {
  const targetNetExposurePct = Math.abs(1 - input.targetHedgeRatio) / (1 + input.targetHedgeRatio);
  const rebateDependencyEstimate = input.costFilter.verdict === "rebate_dependent" ? "high" : input.costFilter.verdict === "blocked" ? "extreme" : "low";
  const riskFlags = [
    ...input.failedBreakoutRisk.reasons,
    ...input.costFilter.reasons,
    ...(input.executionMismatchRisk === "high" ? ["execution_mismatch_high"] : []),
    ...(targetNetExposurePct > 0.2 ? ["target_net_exposure_above_20pct"] : [])
  ];
  const action: HedgeIntentRepairAction =
    input.costFilter.verdict === "blocked" ? "block_cost_negative_cycle"
      : input.costFilter.verdict === "rebate_dependent" ? "block_rebate_dependent_cycle"
        : input.executionMismatchRisk === "high" ? "blocked"
          : input.failedBreakoutRisk.verdict === "blocked" ? "wait_retest_before_open"
            : input.failedBreakoutRisk.verdict === "protection_only" ? "open_protection_leg_only"
              : input.failedBreakoutRisk.verdict === "reduce_trend_leg" ? "reduce_trend_leg_on_failed_breakout"
                : targetNetExposurePct > 0.12 ? "open_directional_with_protection"
                  : "open_balanced_hedge";
  const verdict: RepairedHedgeIntent["verdict"] = action.startsWith("block") || action === "blocked" ? "blocked" : action === "wait_retest_before_open" || action === "open_protection_leg_only" ? "observe_only" : "research_only";
  return {
    hedgeIntentId: `repaired_intent_${input.symbol}_${input.timeframe}_${input.timestamp}`,
    timestamp: input.timestamp,
    symbol: input.symbol,
    timeframe: input.timeframe,
    action,
    targetHedgeRatio: input.targetHedgeRatio,
    targetNetExposurePct,
    expectedCycleEdge: input.expectedCycleEdge,
    expectedCombinedCost: input.expectedCombinedCost,
    rebateDependencyEstimate,
    executionMismatchRisk: input.executionMismatchRisk,
    riskFlags,
    verdict,
    noLiveExecution: true
  };
}

export function validateRepairedHedgeIntent(intent: RepairedHedgeIntent): { verdict: "pass" | "blocked"; reasons: string[] } {
  const reasons = [
    ...(intent.targetHedgeRatio < 0.8 || intent.targetHedgeRatio > 1.2 ? ["hedge_ratio_outside_repair_band"] : []),
    ...(intent.targetNetExposurePct > 0.2 ? ["net_exposure_target_too_high"] : []),
    ...(intent.executionMismatchRisk === "high" ? ["execution_mismatch_high"] : []),
    ...(intent.action === "block_rebate_dependent_cycle" ? ["rebate_dependent_cycle_blocked"] : []),
    ...(intent.action === "block_cost_negative_cycle" ? ["cost_negative_cycle_blocked"] : [])
  ];
  return { verdict: reasons.length > 0 ? "blocked" : "pass", reasons };
}
