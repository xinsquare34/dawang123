import type { RegimeQuality } from "./regimeQualityClassifier.ts";
import type { NoRebateSurvivalDecision } from "./noRebateSurvivalGate.ts";
import type { MinimumEdgeDecision } from "./minimumEdgeGate.ts";
import type { FailedBreakoutHardBlockResult } from "./failedBreakoutHardBlockerV3.ts";

export interface HedgeIntentV3 {
  intentId: string;
  timestamp: number;
  symbol: string;
  timeframe: string;
  regimeQuality: RegimeQuality;
  noRebateSurvival: NoRebateSurvivalDecision;
  minimumEdge: MinimumEdgeDecision;
  targetHedgeRatio: number;
  targetNetExposurePct: number;
  targetSizeScale: number;
  action: "open_balanced_hedge" | "open_small_balanced_hedge" | "protection_only" | "wait_retest" | "observe_only" | "no_trade" | "blocked";
  reasons: string[];
  noLiveExecution: true;
}

export function generateHighQualityHedgeIntentV3(input: {
  timestamp: number;
  symbol: string;
  timeframe: string;
  regimeQuality: RegimeQuality;
  noRebateSurvival: NoRebateSurvivalDecision;
  minimumEdge: MinimumEdgeDecision;
  failedBreakout: FailedBreakoutHardBlockResult;
  mismatchRisk: "low" | "medium" | "high";
  targetHedgeRatio?: number;
}): HedgeIntentV3 {
  const targetHedgeRatio = input.targetHedgeRatio ?? 1;
  const targetNetExposurePct = Math.abs(1 - targetHedgeRatio) / (1 + targetHedgeRatio);
  const hardBlocked = input.failedBreakout.verdict === "blocked" || input.noRebateSurvival.verdict === "blocked" || input.noRebateSurvival.verdict === "rebate_dependent" || input.minimumEdge.verdict === "blocked" || input.mismatchRisk === "high" || input.regimeQuality.verdict === "blocked";
  const action: HedgeIntentV3["action"] =
    hardBlocked ? "blocked"
      : input.failedBreakout.verdict === "wait_retest" ? "wait_retest"
        : input.regimeQuality.verdict === "observe_only" || input.minimumEdge.verdict === "observe_only" ? "observe_only"
          : input.regimeQuality.verdict === "tradable_high_quality" && input.noRebateSurvival.verdict === "pass" && input.minimumEdge.verdict === "pass" ? "open_balanced_hedge"
            : input.regimeQuality.verdict === "tradable_small_size" || input.noRebateSurvival.verdict === "pass_with_warning" || input.minimumEdge.verdict === "small_size_only" ? "open_small_balanced_hedge"
              : "no_trade";
  const targetSizeScale = action === "open_balanced_hedge" ? 1 : action === "open_small_balanced_hedge" ? 0.35 : 0;
  const reasons = [...input.regimeQuality.reasons, ...input.noRebateSurvival.reasons, ...input.minimumEdge.reasons, ...input.failedBreakout.reasons, ...(input.mismatchRisk === "high" ? ["mismatch_risk_high"] : [])];
  return { intentId: `v3_intent_${input.symbol}_${input.timeframe}_${input.timestamp}`, timestamp: input.timestamp, symbol: input.symbol, timeframe: input.timeframe, regimeQuality: input.regimeQuality, noRebateSurvival: input.noRebateSurvival, minimumEdge: input.minimumEdge, targetHedgeRatio, targetNetExposurePct, targetSizeScale, action, reasons, noLiveExecution: true };
}
