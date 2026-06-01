export interface ExecutionScenario {
  scenarioId: string;
  name: "optimistic_mid_fill" | "conservative_close_fill" | "spread_adjusted_fill" | "volatility_adjusted_fill" | "delayed_fill_1bar" | "delayed_fill_3bars" | "stress_slippage";
  spreadPct: number;
  slippagePct: number;
  latencyBars: number;
  volatilityMultiplier: number;
  feeScenario: string;
  notes: string[];
}

export interface ExecutionQualityResult {
  scenarioId: string;
  grossPnL: number;
  executionCost: number;
  feeCost: number;
  slippageCost: number;
  delayCost: number;
  netPnLAfterExecution: number;
  fillQualityScore: number;
  executionFragility: "low" | "medium" | "high" | "invalid";
  verdict: "robust" | "sensitive" | "fragile" | "invalid";
}

export const DEFAULT_EXECUTION_SCENARIOS: ExecutionScenario[] = [
  { scenarioId: "exec_optimistic_mid", name: "optimistic_mid_fill", spreadPct: 0, slippagePct: 0, latencyBars: 0, volatilityMultiplier: 1, feeScenario: "normal", notes: ["best local simulation case"] },
  { scenarioId: "exec_close", name: "conservative_close_fill", spreadPct: 0.0002, slippagePct: 0.0002, latencyBars: 0, volatilityMultiplier: 1, feeScenario: "normal", notes: [] },
  { scenarioId: "exec_spread", name: "spread_adjusted_fill", spreadPct: 0.0005, slippagePct: 0.0003, latencyBars: 0, volatilityMultiplier: 1, feeScenario: "normal", notes: [] },
  { scenarioId: "exec_vol", name: "volatility_adjusted_fill", spreadPct: 0.0005, slippagePct: 0.0005, latencyBars: 0, volatilityMultiplier: 1.5, feeScenario: "normal", notes: [] },
  { scenarioId: "exec_delay_1", name: "delayed_fill_1bar", spreadPct: 0.0005, slippagePct: 0.0004, latencyBars: 1, volatilityMultiplier: 1.2, feeScenario: "normal", notes: [] },
  { scenarioId: "exec_delay_3", name: "delayed_fill_3bars", spreadPct: 0.0006, slippagePct: 0.0005, latencyBars: 3, volatilityMultiplier: 1.5, feeScenario: "normal", notes: [] },
  { scenarioId: "exec_stress", name: "stress_slippage", spreadPct: 0.001, slippagePct: 0.0015, latencyBars: 2, volatilityMultiplier: 2, feeScenario: "stress", notes: ["stress only; not a live instruction"] }
];

export function simulateExecutionScenarios(input: {
  grossPnL: number;
  notional: number;
  feeRate?: number;
  barReturnVolatility?: number;
  scenarios?: ExecutionScenario[];
}): ExecutionQualityResult[] {
  const feeRate = input.feeRate ?? 0.0004;
  const volatility = input.barReturnVolatility ?? 0.001;
  return (input.scenarios ?? DEFAULT_EXECUTION_SCENARIOS).map((scenario) => {
    const feeCost = input.notional * feeRate;
    const slippageCost = input.notional * scenario.slippagePct * scenario.volatilityMultiplier;
    const spreadCost = input.notional * scenario.spreadPct;
    const delayCost = input.notional * volatility * scenario.latencyBars * scenario.volatilityMultiplier;
    const executionCost = feeCost + slippageCost + spreadCost + delayCost;
    const netPnLAfterExecution = input.grossPnL - executionCost;
    const fillQualityScore = Math.max(0, Math.min(100, 100 - executionCost / Math.max(1, Math.abs(input.grossPnL)) * 100));
    const executionFragility = netPnLAfterExecution <= 0 ? (scenario.name === "optimistic_mid_fill" ? "invalid" : "high") : fillQualityScore < 50 ? "medium" : "low";
    const verdict = executionFragility === "invalid" ? "invalid" : executionFragility === "high" ? "fragile" : executionFragility === "medium" ? "sensitive" : "robust";
    return { scenarioId: scenario.scenarioId, grossPnL: input.grossPnL, executionCost, feeCost, slippageCost, delayCost, netPnLAfterExecution, fillQualityScore, executionFragility, verdict };
  });
}

export function compareExecutionScenarios(results: ExecutionQualityResult[]): { robustCount: number; fragileCount: number; onlyOptimisticProfitable: boolean; verdict: "robust" | "sensitive" | "fragile" | "invalid" } {
  const robustCount = results.filter((result) => result.verdict === "robust").length;
  const fragileCount = results.filter((result) => result.verdict === "fragile" || result.verdict === "invalid").length;
  const profitable = results.filter((result) => result.netPnLAfterExecution > 0);
  const onlyOptimisticProfitable = profitable.length === 1 && profitable[0]?.scenarioId === "exec_optimistic_mid";
  const verdict = results.length === 0 ? "invalid" : onlyOptimisticProfitable ? "invalid" : fragileCount > results.length / 2 ? "fragile" : robustCount >= results.length / 2 ? "robust" : "sensitive";
  return { robustCount, fragileCount, onlyOptimisticProfitable, verdict };
}

export function computeExecutionFragilityScore(results: ExecutionQualityResult[]): number {
  if (results.length === 0) return 100;
  return Math.round(results.filter((result) => result.netPnLAfterExecution <= 0).length / results.length * 100);
}

export function findBreakEvenSlippage(input: { grossPnL: number; notional: number; feeCost?: number }): number {
  return Math.max(0, (input.grossPnL - (input.feeCost ?? 0)) / Math.max(1, input.notional));
}

export function findBreakEvenLatencyBars(input: { grossPnL: number; notional: number; barReturnVolatility: number; fixedCost?: number }): number {
  const budget = input.grossPnL - (input.fixedCost ?? 0);
  if (budget <= 0) return 0;
  return Math.floor(budget / Math.max(1e-9, input.notional * input.barReturnVolatility));
}
