import type { CostBreakdown, CostModelInput, RebateAuditInput, RebateAuditReport } from "./types.ts";

function money(value: number): number {
  return Math.round(value * 1e8) / 1e8;
}

export function calculateCost(input: CostModelInput): CostBreakdown {
  if (input.notional < 0) throw new Error("notional must be non-negative");
  if (input.rebateRate < 0 || input.rebateRate > 1) throw new Error("rebateRate must be between 0 and 1");
  if (input.feeRate < 0 || input.slippagePct < 0) throw new Error("fee and slippage cannot be negative");

  const feePaid = input.notional * input.feeRate;
  const rebateReceived = feePaid * input.rebateRate;
  const effectiveFee = feePaid - rebateReceived;
  const spreadCost = input.notional * Math.max(0, input.spreadPct / 2);
  const slippageCost = input.notional * input.slippagePct + spreadCost;
  const fundingCost = input.notional * input.fundingRate * input.holdingPeriodFactor;
  const netPnLAfterAllCosts = input.grossPnL - effectiveFee - slippageCost - fundingCost;

  return {
    grossPnL: money(input.grossPnL),
    feePaid: money(feePaid),
    rebateReceived: money(rebateReceived),
    effectiveFee: money(effectiveFee),
    slippageCost: money(slippageCost),
    fundingCost: money(fundingCost),
    netPnLAfterAllCosts: money(netPnLAfterAllCosts)
  };
}

export function auditRebateDependency(input: RebateAuditInput): RebateAuditReport {
  const reasons: string[] = [];
  const denominator = Math.max(Math.abs(input.netPnLAfterAllCosts), 1e-9);
  const rebatePnLShare = Math.abs(input.rebateReceived) / denominator;
  const rebateDependencyScore = Math.min(1, rebatePnLShare);
  let rebateDependency: RebateAuditReport["rebateDependency"] = "low";
  let verdict: RebateAuditReport["verdict"] = "continue_validation";
  let possibleFeeFarmingPattern = false;

  if (input.withoutRebatePnL < 0 && input.withRebatePnL > 0) {
    rebateDependency = "high";
    verdict = "reject_for_live";
    reasons.push("strategy_only_profitable_with_rebate");
  }

  if (rebatePnLShare > 0.5) {
    rebateDependency = "high";
    verdict = "reject_for_live";
    reasons.push("rebate_dependency_too_high");
  } else if (rebatePnLShare > 0.25) {
    rebateDependency = "medium";
    reasons.push("rebate_dependency_material");
  }

  if (input.avgEdgePerTrade < input.estimatedCostBuffer) {
    verdict = "reject";
    reasons.push("avg_edge_below_cost_buffer");
  }

  if (input.tradeCount > 1000 && input.avgEdgePerTrade < input.estimatedCostBuffer * 1.25) {
    possibleFeeFarmingPattern = true;
    rebateDependency = "high";
    verdict = "reject";
    reasons.push("possible_fee_farming_pattern");
  }

  if (input.netPnLAfterAllCosts <= 0) {
    verdict = "reject";
    reasons.push("net_pnl_after_all_costs_not_positive");
  }

  return {
    grossPnL: money(input.grossPnL),
    withoutRebatePnL: money(input.withoutRebatePnL),
    withRebatePnL: money(input.withRebatePnL),
    feePaid: money(input.feePaid),
    rebateReceived: money(input.rebateReceived),
    effectiveFee: money(input.effectiveFee),
    slippageCost: money(input.slippageCost),
    fundingCost: money(input.fundingCost),
    netPnLAfterAllCosts: money(input.netPnLAfterAllCosts),
    rebateDependency,
    rebatePnLShare: Math.round(rebatePnLShare * 1e6) / 1e6,
    rebateDependencyScore: Math.round(rebateDependencyScore * 1e6) / 1e6,
    possibleFeeFarmingPattern,
    verdict,
    reason: reasons[0] ?? "rebate_dependency_low",
    reasons
  };
}
