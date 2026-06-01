export interface NoRebateSurvivalDecision {
  expectedGrossEdge: number;
  expectedFee: number;
  expectedSlippage: number;
  expectedFunding: number;
  expectedMismatchCost: number;
  netExpectedWithoutRebate: number;
  netExpectedWith60Rebate: number;
  rebateContributionPct: number;
  verdict: "pass" | "pass_with_warning" | "rebate_dependent" | "blocked";
  reasons: string[];
}

export function evaluateNoRebateSurvival(input: {
  expectedGrossEdge: number;
  expectedFee: number;
  expectedSlippage: number;
  expectedFunding?: number;
  expectedMismatchCost?: number;
  rebateRate?: number;
}): NoRebateSurvivalDecision {
  const expectedFunding = input.expectedFunding ?? 0;
  const expectedMismatchCost = input.expectedMismatchCost ?? 0;
  const netExpectedWithoutRebate = input.expectedGrossEdge - input.expectedFee - input.expectedSlippage - expectedFunding - expectedMismatchCost;
  const rebate = input.expectedFee * (input.rebateRate ?? 0.6);
  const netExpectedWith60Rebate = netExpectedWithoutRebate + rebate;
  const rebateContributionPct = Math.abs(netExpectedWith60Rebate) === 0 ? 0 : rebate / Math.abs(netExpectedWith60Rebate);
  const verdict: NoRebateSurvivalDecision["verdict"] =
    netExpectedWithoutRebate < -Math.abs(input.expectedFee) * 0.5 ? "blocked"
      : netExpectedWithoutRebate < 0 && netExpectedWith60Rebate > 0 ? "rebate_dependent"
        : rebateContributionPct > 0.5 ? "rebate_dependent"
          : netExpectedWithoutRebate >= 0 ? "pass"
            : "pass_with_warning";
  const reasons = [
    ...(netExpectedWithoutRebate < 0 ? ["no_rebate_net_not_positive"] : []),
    ...(rebateContributionPct > 0.5 ? ["rebate_contribution_above_50pct"] : []),
    ...(verdict === "blocked" ? ["no_rebate_survival_failed"] : [])
  ];
  return { expectedGrossEdge: input.expectedGrossEdge, expectedFee: input.expectedFee, expectedSlippage: input.expectedSlippage, expectedFunding, expectedMismatchCost, netExpectedWithoutRebate, netExpectedWith60Rebate, rebateContributionPct, verdict, reasons };
}
