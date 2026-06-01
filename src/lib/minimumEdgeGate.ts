export interface MinimumEdgeDecision {
  expectedCycleMovePct: number;
  estimatedTotalCostPct: number;
  mismatchBufferPct: number;
  safetyMarginPct: number;
  requiredEdgePct: number;
  edgeToCostRatio: number;
  verdict: "pass" | "small_size_only" | "observe_only" | "blocked";
  reasons: string[];
}

export function evaluateMinimumEdge(input: {
  expectedCycleMovePct: number;
  estimatedTotalCostPct: number;
  mismatchBufferPct?: number;
  safetyMarginPct?: number;
}): MinimumEdgeDecision {
  const mismatchBufferPct = input.mismatchBufferPct ?? 0;
  const safetyMarginPct = input.safetyMarginPct ?? input.estimatedTotalCostPct * 0.2;
  const requiredEdgePct = input.estimatedTotalCostPct + mismatchBufferPct + safetyMarginPct;
  const edgeToCostRatio = requiredEdgePct === 0 ? Infinity : input.expectedCycleMovePct / requiredEdgePct;
  const verdict: MinimumEdgeDecision["verdict"] = edgeToCostRatio >= 2 ? "pass" : edgeToCostRatio >= 1.5 ? "small_size_only" : edgeToCostRatio >= 1.2 ? "observe_only" : "blocked";
  const reasons = [
    ...(verdict === "blocked" ? ["edge_to_cost_ratio_below_1_2"] : []),
    ...(verdict === "observe_only" ? ["edge_to_cost_ratio_observe_only"] : []),
    ...(verdict === "small_size_only" ? ["edge_to_cost_ratio_small_size_only"] : [])
  ];
  return { expectedCycleMovePct: input.expectedCycleMovePct, estimatedTotalCostPct: input.estimatedTotalCostPct, mismatchBufferPct, safetyMarginPct, requiredEdgePct, edgeToCostRatio, verdict, reasons };
}
