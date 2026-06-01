import type { SignalRecord } from "./signalRegistry.ts";

export type HedgeIntentFamily =
  | "dual_account_hedge_vol_capture"
  | "breakout_retest_hedge"
  | "trend_leg_with_protection"
  | "delta_neutral_volatility_capture"
  | "mean_reversion_hedge_band"
  | "failed_breakout_hedge_defense";

export type HedgeIntentAction =
  | "open_both_legs"
  | "open_long_with_short_protection"
  | "open_short_with_long_protection"
  | "rebalance_hedge_ratio"
  | "reduce_long_leg"
  | "reduce_short_leg"
  | "close_both_legs"
  | "emergency_close_simulated"
  | "observe_only"
  | "blocked";

export interface HedgeIntent {
  hedgeIntentId: string;
  timestamp: number;
  symbol: string;
  timeframe: string;
  strategyFamily: HedgeIntentFamily;
  action: HedgeIntentAction;
  targetHedgeRatio: number;
  targetNetExposurePct: number;
  expectedCycleEdge: number;
  expectedCombinedCost: number;
  rebateDependencyEstimate: number;
  executionMismatchRisk: "low" | "medium" | "high";
  regime: string;
  riskFlags: string[];
  verdict: "pass" | "observe_only" | "blocked";
}

export function validateHedgeIntent(intent: HedgeIntent): { verdict: "pass" | "blocked"; reasons: string[] } {
  const reasons = [
    ...(intent.targetHedgeRatio < 0.6 || intent.targetHedgeRatio > 1.5 ? ["target_hedge_ratio_outside_research_bounds"] : []),
    ...(intent.targetNetExposurePct > 0.35 ? ["target_net_exposure_too_high"] : []),
    ...(intent.rebateDependencyEstimate > 0.5 ? ["rebate_dependency_high"] : []),
    ...(intent.action === "blocked" ? ["intent_blocked"] : []),
    ...(intent.executionMismatchRisk === "high" ? ["execution_mismatch_high"] : [])
  ];
  return { verdict: reasons.length > 0 ? "blocked" : "pass", reasons };
}

export function generateHedgeIntent(input: Omit<HedgeIntent, "hedgeIntentId" | "verdict"> & { hedgeIntentId?: string }): HedgeIntent {
  const draft: HedgeIntent = {
    ...input,
    hedgeIntentId: input.hedgeIntentId ?? `hedge_intent_${input.symbol}_${input.timestamp}`,
    verdict: "pass"
  };
  const validation = validateHedgeIntent(draft);
  return { ...draft, verdict: validation.verdict === "blocked" ? "blocked" : draft.expectedCycleEdge > draft.expectedCombinedCost ? "pass" : "observe_only", riskFlags: [...draft.riskFlags, ...validation.reasons] };
}

export function convertLegacySignalToHedgeIntent(signal: SignalRecord): HedgeIntent {
  const action: HedgeIntentAction = signal.signalType === "long_candidate"
    ? "open_long_with_short_protection"
    : signal.signalType === "short_candidate"
      ? "open_short_with_long_protection"
      : signal.signalType === "hedge_candidate"
        ? "open_both_legs"
        : "observe_only";
  return generateHedgeIntent({
    timestamp: signal.timestamp,
    symbol: signal.symbol,
    timeframe: signal.timeframe,
    strategyFamily: "trend_leg_with_protection",
    action,
    targetHedgeRatio: 1,
    targetNetExposurePct: 0.1,
    expectedCycleEdge: signal.expectedEdge,
    expectedCombinedCost: signal.costEstimate * 2,
    rebateDependencyEstimate: 0,
    executionMismatchRisk: "medium",
    regime: signal.regime,
    riskFlags: signal.riskFlags,
    hedgeIntentId: `hedge_intent_${signal.signalId}`
  });
}

export function blockUnsafeHedgeIntent(intent: HedgeIntent, reason: string): HedgeIntent {
  return { ...intent, action: "blocked", verdict: "blocked", riskFlags: [...intent.riskFlags, reason] };
}
