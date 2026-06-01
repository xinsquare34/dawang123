export interface NoRebateEdgeExpansionDecision {
  expectedGrossEdgePct: number;
  expectedNoRebateCostPct: number;
  expandedSafetyBufferPct: number;
  requiredNoRebateEdgePct: number;
  noRebateEdgeRatio: number;
  verdict: "pass" | "small_size_only" | "observe_only" | "blocked";
  reasons: string[];
}

export function evaluateNoRebateEdgeExpansion(input: { expectedGrossEdgePct: number; expectedNoRebateCostPct: number; expandedSafetyBufferPct?: number }): NoRebateEdgeExpansionDecision {
  const expandedSafetyBufferPct = input.expandedSafetyBufferPct ?? input.expectedNoRebateCostPct * 0.75;
  const requiredNoRebateEdgePct = input.expectedNoRebateCostPct + expandedSafetyBufferPct;
  const noRebateEdgeRatio = requiredNoRebateEdgePct === 0 ? Infinity : input.expectedGrossEdgePct / requiredNoRebateEdgePct;
  const verdict: NoRebateEdgeExpansionDecision["verdict"] = noRebateEdgeRatio >= 2.4 ? "pass" : noRebateEdgeRatio >= 1.8 ? "small_size_only" : noRebateEdgeRatio >= 1.3 ? "observe_only" : "blocked";
  const reasons = [
    ...(verdict === "blocked" ? ["no_rebate_edge_not_enough"] : []),
    ...(verdict === "observe_only" ? ["no_rebate_edge_observe_only"] : []),
    ...(verdict === "small_size_only" ? ["no_rebate_edge_small_size_only"] : [])
  ];
  return { expectedGrossEdgePct: input.expectedGrossEdgePct, expectedNoRebateCostPct: input.expectedNoRebateCostPct, expandedSafetyBufferPct, requiredNoRebateEdgePct, noRebateEdgeRatio, verdict, reasons };
}
