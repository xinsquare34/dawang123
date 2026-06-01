import type { PerformanceReport } from "./types.ts";

export type CostFragility = "robust" | "sensitive" | "fragile" | "invalid";

export interface TCAReport {
  grossPnL: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  spreadCost: number;
  slippageCost: number;
  fundingCost: number;
  latencyPenaltyEstimate: number;
  totalCost: number;
  netPnLAfterTotalCost: number;
  costAsPctOfGrossPnL: number;
  costAsPctOfNotional: number;
  breakEvenCost: number;
  costFragility: CostFragility;
  verdict: "pass" | "warning" | "reject" | "reject_for_live";
  warnings: string[];
}

export function generateTCAReport(input: {
  report: PerformanceReport;
  notional?: number;
  spreadCost?: number;
  latencyPenaltyEstimate?: number;
  slippageFragilityVerdict?: "robust" | "watch" | "fragile";
}): TCAReport {
  const grossPnL = input.report.grossPnL;
  const spreadCost = input.spreadCost ?? input.report.slippageCost * 0.35;
  const latencyPenaltyEstimate = input.latencyPenaltyEstimate ?? 0;
  const totalCost = input.report.effectiveFee + spreadCost + input.report.slippageCost + input.report.fundingCost + latencyPenaltyEstimate;
  const netPnLAfterTotalCost = grossPnL - totalCost;
  const notional = input.notional ?? input.report.tradeJournal.reduce((sum, trade) => sum + trade.entryPrice * trade.quantity, 0);
  const costAsPctOfGrossPnL = grossPnL === 0 ? 1 : Math.abs(totalCost) / Math.abs(grossPnL);
  const costAsPctOfNotional = notional === 0 ? 0 : totalCost / notional;
  const breakEvenCost = Math.max(0, grossPnL);
  const warnings: string[] = [];
  if (costAsPctOfGrossPnL > 0.5) warnings.push("total_cost_exceeds_50pct_of_gross_pnl");
  if (input.report.rebateDependencyScore > 0.5) warnings.push("rebate_dependency_high");
  if (input.slippageFragilityVerdict === "fragile") warnings.push("slippage_fragile");
  const costFragility: CostFragility =
    grossPnL <= 0
      ? "invalid"
      : input.slippageFragilityVerdict === "fragile" || costAsPctOfGrossPnL > 0.85
        ? "fragile"
        : costAsPctOfGrossPnL > 0.5
          ? "sensitive"
          : "robust";
  const verdict =
    input.report.rebateDependencyScore > 0.5
      ? "reject_for_live"
      : netPnLAfterTotalCost <= 0
        ? "reject"
        : warnings.length > 0
          ? "warning"
          : "pass";
  return {
    grossPnL,
    feePaid: input.report.feePaid,
    rebateReceived: input.report.rebateReceived,
    effectiveFee: input.report.effectiveFee,
    spreadCost,
    slippageCost: input.report.slippageCost,
    fundingCost: input.report.fundingCost,
    latencyPenaltyEstimate,
    totalCost,
    netPnLAfterTotalCost,
    costAsPctOfGrossPnL,
    costAsPctOfNotional,
    breakEvenCost,
    costFragility,
    verdict,
    warnings
  };
}
