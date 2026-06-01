export interface CostPositiveHedgeFilter {
  expectedCycleMovePct: number;
  totalFeePct: number;
  expectedSlippagePct: number;
  expectedFundingPct: number;
  executionMismatchBufferPct: number;
  rebateAdjustedCostPct: number;
  noRebateCostPct: number;
  requiredEdgeMultiplier: number;
  passWithRebate: boolean;
  passWithoutRebate: boolean;
  verdict: "pass" | "pass_with_warning" | "rebate_dependent" | "blocked";
  reasons: string[];
}

export function evaluateCostPositiveHedge(input: {
  expectedCycleMovePct: number;
  totalFeePct: number;
  expectedSlippagePct: number;
  expectedFundingPct?: number;
  executionMismatchBufferPct?: number;
  rebateRate?: number;
  requiredEdgeMultiplier?: number;
}): CostPositiveHedgeFilter {
  const expectedFundingPct = input.expectedFundingPct ?? 0;
  const executionMismatchBufferPct = input.executionMismatchBufferPct ?? 0;
  const requiredEdgeMultiplier = input.requiredEdgeMultiplier ?? 1.2;
  const noRebateCostPct = input.totalFeePct + input.expectedSlippagePct + expectedFundingPct + executionMismatchBufferPct;
  const rebateAdjustedCostPct = input.totalFeePct * (1 - (input.rebateRate ?? 0.6)) + input.expectedSlippagePct + expectedFundingPct + executionMismatchBufferPct;
  const passWithoutRebate = input.expectedCycleMovePct > noRebateCostPct * requiredEdgeMultiplier;
  const passWithRebate = input.expectedCycleMovePct > rebateAdjustedCostPct * requiredEdgeMultiplier;
  const verdict: CostPositiveHedgeFilter["verdict"] = passWithoutRebate ? "pass" : passWithRebate ? "rebate_dependent" : input.expectedCycleMovePct > noRebateCostPct ? "pass_with_warning" : "blocked";
  const reasons = [
    ...(passWithoutRebate ? [] : ["no_rebate_edge_not_sufficient"]),
    ...(passWithRebate && !passWithoutRebate ? ["passes_only_with_rebate"] : []),
    ...(verdict === "blocked" ? ["expected_edge_below_cost_buffer"] : [])
  ];
  return { expectedCycleMovePct: input.expectedCycleMovePct, totalFeePct: input.totalFeePct, expectedSlippagePct: input.expectedSlippagePct, expectedFundingPct, executionMismatchBufferPct, rebateAdjustedCostPct, noRebateCostPct, requiredEdgeMultiplier, passWithRebate, passWithoutRebate, verdict, reasons };
}
