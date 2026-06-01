export interface CostScenario {
  name: "ideal_low_cost" | "normal_exchange_cost" | "high_slippage" | "high_volatility_cost" | "no_rebate" | "rebate_60pct" | "stress_cost";
  makerFeeRate: number;
  takerFeeRate: number;
  rebateRate: number;
  spreadPct: number;
  slippagePct: number;
  fundingRate: number;
  latencyPenaltyPct: number;
  volatilityMultiplier: number;
}

export interface CostScenarioResult {
  scenarioName: CostScenario["name"];
  netPnL: number;
  totalCost: number;
  survives: boolean;
  verdict: "pass" | "fragile" | "rebate_dependent" | "reject";
}

export const COST_SCENARIOS: CostScenario[] = [
  { name: "ideal_low_cost", makerFeeRate: 0.0001, takerFeeRate: 0.0002, rebateRate: 0.6, spreadPct: 0.0001, slippagePct: 0.0001, fundingRate: 0, latencyPenaltyPct: 0, volatilityMultiplier: 1 },
  { name: "normal_exchange_cost", makerFeeRate: 0.0002, takerFeeRate: 0.0005, rebateRate: 0.4, spreadPct: 0.0003, slippagePct: 0.0005, fundingRate: 0, latencyPenaltyPct: 0.0001, volatilityMultiplier: 1 },
  { name: "high_slippage", makerFeeRate: 0.0002, takerFeeRate: 0.0005, rebateRate: 0.4, spreadPct: 0.0006, slippagePct: 0.0015, fundingRate: 0, latencyPenaltyPct: 0.0002, volatilityMultiplier: 1.2 },
  { name: "high_volatility_cost", makerFeeRate: 0.0002, takerFeeRate: 0.0006, rebateRate: 0.3, spreadPct: 0.0009, slippagePct: 0.0018, fundingRate: 0.0001, latencyPenaltyPct: 0.0003, volatilityMultiplier: 1.6 },
  { name: "no_rebate", makerFeeRate: 0.0002, takerFeeRate: 0.0005, rebateRate: 0, spreadPct: 0.0003, slippagePct: 0.0005, fundingRate: 0, latencyPenaltyPct: 0.0001, volatilityMultiplier: 1 },
  { name: "rebate_60pct", makerFeeRate: 0.0002, takerFeeRate: 0.0005, rebateRate: 0.6, spreadPct: 0.0003, slippagePct: 0.0005, fundingRate: 0, latencyPenaltyPct: 0.0001, volatilityMultiplier: 1 },
  { name: "stress_cost", makerFeeRate: 0.0003, takerFeeRate: 0.0008, rebateRate: 0, spreadPct: 0.0012, slippagePct: 0.0025, fundingRate: 0.0002, latencyPenaltyPct: 0.0005, volatilityMultiplier: 2 }
];

export function runAdvancedCostScenarios(input: {
  grossPnL: number;
  notional: number;
  scenarios?: CostScenario[];
}): { results: CostScenarioResult[]; verdict: "robust_candidate" | "fragile" | "rebate_dependent" | "reject" } {
  const scenarios = input.scenarios ?? COST_SCENARIOS;
  const results = scenarios.map((scenario) => {
    const feePaid = input.notional * scenario.takerFeeRate;
    const rebate = feePaid * scenario.rebateRate;
    const spread = input.notional * scenario.spreadPct;
    const slippage = input.notional * scenario.slippagePct * scenario.volatilityMultiplier;
    const funding = input.notional * scenario.fundingRate;
    const latency = input.notional * scenario.latencyPenaltyPct;
    const totalCost = feePaid - rebate + spread + slippage + funding + latency;
    const netPnL = input.grossPnL - totalCost;
    const survives = netPnL > 0;
    const verdict: CostScenarioResult["verdict"] =
      survives && scenario.name === "rebate_60pct" ? "rebate_dependent" : survives ? "pass" : scenario.name === "stress_cost" ? "fragile" : "reject";
    return { scenarioName: scenario.name, netPnL, totalCost, survives, verdict };
  });
  const idealSurvives = results.find((result) => result.scenarioName === "ideal_low_cost")?.survives ?? false;
  const normalSurvives = results.find((result) => result.scenarioName === "normal_exchange_cost")?.survives ?? false;
  const noRebateSurvives = results.find((result) => result.scenarioName === "no_rebate")?.survives ?? false;
  const rebateSurvives = results.find((result) => result.scenarioName === "rebate_60pct")?.survives ?? false;
  const stressSurvives = results.find((result) => result.scenarioName === "stress_cost")?.survives ?? false;
  const verdict = !idealSurvives ? "reject" : rebateSurvives && !noRebateSurvives ? "rebate_dependent" : stressSurvives ? "robust_candidate" : normalSurvives ? "fragile" : "reject";
  return { results, verdict };
}
