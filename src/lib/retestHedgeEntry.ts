export interface RetestHedgeEntryDecision {
  breakoutDetected: boolean;
  retestObserved: boolean;
  retestHeld: boolean;
  volumeContinued: boolean;
  hedgeRatioSafe: boolean;
  expectedEdgeAfterCost: number;
  decision: "enter_balanced_hedge" | "enter_small_hedge" | "wait" | "observe_only" | "blocked";
  reasons: string[];
}

export function evaluateRetestHedgeEntry(input: {
  breakoutDetected: boolean;
  retestObserved: boolean;
  retestHeld: boolean;
  volumeContinuationRatio: number;
  hedgeRatio: number;
  expectedEdgePct: number;
  costBufferPct: number;
}): RetestHedgeEntryDecision {
  const volumeContinued = input.volumeContinuationRatio >= 1;
  const hedgeRatioSafe = input.hedgeRatio >= 0.8 && input.hedgeRatio <= 1.2;
  const expectedEdgeAfterCost = input.expectedEdgePct - input.costBufferPct;
  const reasons = [
    ...(input.breakoutDetected ? [] : ["no_breakout_detected"]),
    ...(input.retestObserved ? [] : ["retest_not_observed"]),
    ...(input.retestHeld ? [] : ["retest_failed"]),
    ...(volumeContinued ? [] : ["volume_not_continued"]),
    ...(hedgeRatioSafe ? [] : ["hedge_ratio_not_safe"]),
    ...(expectedEdgeAfterCost > 0 ? [] : ["edge_after_cost_not_positive"])
  ];
  const decision: RetestHedgeEntryDecision["decision"] =
    !input.breakoutDetected ? "observe_only"
      : !input.retestObserved || !input.retestHeld ? "wait"
        : !hedgeRatioSafe || expectedEdgeAfterCost <= 0 ? "blocked"
          : volumeContinued && expectedEdgeAfterCost > input.costBufferPct ? "enter_balanced_hedge"
            : "enter_small_hedge";
  return { breakoutDetected: input.breakoutDetected, retestObserved: input.retestObserved, retestHeld: input.retestHeld, volumeContinued, hedgeRatioSafe, expectedEdgeAfterCost, decision, reasons };
}
