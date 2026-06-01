import type { HedgeCycle } from "./hedgeCycle.ts";

export interface DualAccountRebateAudit {
  hedgeCycleCount: number;
  netWithoutRebate: number;
  netWith60Rebate: number;
  totalRebate: number;
  rebateContributionPct: number;
  breakEvenRebateRate: number | null;
  feeToGrossEdgeRatio: number;
  turnoverToNetProfitRatio: number | null;
  dependencyLevel: "low" | "medium" | "high" | "extreme";
  verdict: "pass" | "warning" | "reject";
  reasons: string[];
}

export function auditDualAccountRebateDependency(cycles: HedgeCycle[]): DualAccountRebateAudit {
  const netWithoutRebate = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const totalRebate = cycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  const netWith60Rebate = netWithoutRebate + totalRebate;
  const totalFee = cycles.reduce((sum, cycle) => sum + cycle.totalFee, 0);
  const grossEdge = cycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0);
  const turnover = cycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0);
  const rebateContributionPct = Math.abs(netWith60Rebate) === 0 ? 0 : totalRebate / Math.abs(netWith60Rebate);
  const breakEvenRebateRate = totalRebate === 0 ? null : Math.max(0, Math.min(1, -netWithoutRebate / totalRebate * 0.6));
  const feeToGrossEdgeRatio = grossEdge === 0 ? 0 : totalFee / grossEdge;
  const turnoverToNetProfitRatio = netWith60Rebate === 0 ? null : turnover / Math.abs(netWith60Rebate);
  const dependencyLevel: DualAccountRebateAudit["dependencyLevel"] =
    netWithoutRebate < 0 && netWith60Rebate > 0 ? "extreme"
      : rebateContributionPct > 0.5 ? "high"
        : rebateContributionPct > 0.25 ? "medium"
          : "low";
  const reasons = [
    ...(netWithoutRebate < 0 && netWith60Rebate > 0 ? ["profitable_only_after_rebate"] : []),
    ...(rebateContributionPct > 0.5 ? ["rebate_contribution_above_50pct"] : []),
    ...((turnoverToNetProfitRatio ?? 0) > 1000 ? ["turnover_to_net_profit_churn_risk"] : [])
  ];
  const verdict = dependencyLevel === "extreme" || reasons.includes("turnover_to_net_profit_churn_risk") ? "reject" : dependencyLevel === "high" ? "warning" : "pass";
  return { hedgeCycleCount: cycles.length, netWithoutRebate, netWith60Rebate, totalRebate, rebateContributionPct, breakEvenRebateRate, feeToGrossEdgeRatio, turnoverToNetProfitRatio, dependencyLevel, verdict, reasons };
}
