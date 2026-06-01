export interface ChurnRiskReport {
  cycleCount: number;
  grossTurnover: number;
  netPnl: number;
  feeTotal: number;
  rebateTotal: number;
  turnoverToNetProfitRatio: number | null;
  feeToGrossEdgeRatio: number;
  churnRiskLevel: "low" | "medium" | "high" | "extreme";
  verdict: "pass" | "warning" | "reject";
  reasons: string[];
}

export function evaluateChurnRisk(input: {
  cycleCount: number;
  grossTurnover: number;
  netPnl: number;
  feeTotal: number;
  rebateTotal: number;
  grossEdge: number;
}): ChurnRiskReport {
  const turnoverToNetProfitRatio = input.netPnl === 0 ? null : input.grossTurnover / Math.abs(input.netPnl);
  const feeToGrossEdgeRatio = input.grossEdge === 0 ? Infinity : input.feeTotal / Math.abs(input.grossEdge);
  const rebateShare = input.netPnl === 0 ? Infinity : input.rebateTotal / Math.abs(input.netPnl);
  const churnRiskLevel: ChurnRiskReport["churnRiskLevel"] =
    (turnoverToNetProfitRatio ?? Infinity) > 2000 || feeToGrossEdgeRatio > 0.8 || rebateShare > 0.75 ? "extreme"
      : (turnoverToNetProfitRatio ?? 0) > 1000 || feeToGrossEdgeRatio > 0.5 || rebateShare > 0.5 ? "high"
        : (turnoverToNetProfitRatio ?? 0) > 500 || feeToGrossEdgeRatio > 0.25 ? "medium"
          : "low";
  const reasons = [
    ...((turnoverToNetProfitRatio ?? 0) > 1000 ? ["turnover_to_net_profit_high"] : []),
    ...(feeToGrossEdgeRatio > 0.5 ? ["fee_to_gross_edge_high"] : []),
    ...(rebateShare > 0.5 ? ["rebate_share_high"] : [])
  ];
  return {
    cycleCount: input.cycleCount,
    grossTurnover: input.grossTurnover,
    netPnl: input.netPnl,
    feeTotal: input.feeTotal,
    rebateTotal: input.rebateTotal,
    turnoverToNetProfitRatio,
    feeToGrossEdgeRatio,
    churnRiskLevel,
    verdict: churnRiskLevel === "extreme" ? "reject" : churnRiskLevel === "high" ? "warning" : "pass",
    reasons
  };
}
