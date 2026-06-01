export interface FeeRebateScenario {
  rebateRate: 0 | 0.2 | 0.4 | 0.6 | 0.8;
  makerFeeRate: number;
  takerFeeRate: number;
  effectiveFee: number;
  notes: string[];
}

export interface FeeRebateScenarioResult {
  rebateRate: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  netAfterCost: number;
  verdict: "positive_after_cost" | "negative_after_cost";
}

export interface FeeRebateScenarioMatrixResult {
  scenarioResults: FeeRebateScenarioResult[];
  noRebateResult: FeeRebateScenarioResult;
  rebate60Result: FeeRebateScenarioResult;
  rebateDependencyCurve: Array<{ rebateRate: number; netAfterCost: number }>;
  breakEvenRebateRate: number | null;
  verdict: "reject" | "rebate_dependent" | "cost_advantage_candidate" | "continue_validation";
}

export const DEFAULT_FEE_REBATE_SCENARIOS: FeeRebateScenario[] = [0, 0.2, 0.4, 0.6, 0.8].map((rebateRate) => ({
  rebateRate: rebateRate as FeeRebateScenario["rebateRate"],
  makerFeeRate: 0.0002,
  takerFeeRate: 0.0005,
  effectiveFee: 0.0005 * (1 - rebateRate),
  notes: rebateRate === 0.6 ? ["fixed_60pct_rebate_cost_scenario"] : []
}));

export function runFeeRebateScenarioMatrix(input: {
  grossPnL: number;
  notional: number;
  slippageCost?: number;
  fundingCost?: number;
  scenarios?: FeeRebateScenario[];
}): FeeRebateScenarioMatrixResult {
  const scenarios = input.scenarios ?? DEFAULT_FEE_REBATE_SCENARIOS;
  const scenarioResults = scenarios.map((scenario) => {
    const feePaid = input.notional * scenario.takerFeeRate;
    const rebateReceived = feePaid * scenario.rebateRate;
    const effectiveFee = feePaid - rebateReceived;
    const netAfterCost = input.grossPnL - effectiveFee - (input.slippageCost ?? 0) - (input.fundingCost ?? 0);
    return { rebateRate: scenario.rebateRate, feePaid, rebateReceived, effectiveFee, netAfterCost, verdict: netAfterCost > 0 ? "positive_after_cost" as const : "negative_after_cost" as const };
  });
  const noRebateResult = scenarioResults.find((result) => result.rebateRate === 0) ?? scenarioResults[0]!;
  const rebate60Result = scenarioResults.find((result) => result.rebateRate === 0.6) ?? scenarioResults[scenarioResults.length - 1]!;
  const breakEven = scenarioResults.find((result) => result.netAfterCost > 0)?.rebateRate ?? null;
  const verdict =
    noRebateResult.netAfterCost <= 0 && rebate60Result.netAfterCost > 0 ? "rebate_dependent"
      : noRebateResult.netAfterCost > -Math.abs(input.grossPnL) * 0.15 && rebate60Result.netAfterCost > noRebateResult.netAfterCost ? "cost_advantage_candidate"
        : scenarioResults.every((result) => result.netAfterCost <= 0) ? "reject"
          : "continue_validation";
  return {
    scenarioResults,
    noRebateResult,
    rebate60Result,
    rebateDependencyCurve: scenarioResults.map((result) => ({ rebateRate: result.rebateRate, netAfterCost: result.netAfterCost })),
    breakEvenRebateRate: breakEven,
    verdict
  };
}
