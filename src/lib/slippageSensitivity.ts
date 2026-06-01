import { runBacktestFromOhlcv } from "./backtest.ts";
import type { BacktestOptions, OHLCVBar, PerformanceReport } from "./types.ts";

export interface SlippageScenarioResult {
  slippagePct: number;
  report: PerformanceReport;
  netReturnAfterFunding: number;
}

export interface SlippageSensitivityResult {
  scenarioResults: SlippageScenarioResult[];
  breakEvenSlippage: number | null;
  slippageFragilityScore: number;
  verdict: "robust" | "watch" | "fragile";
}

export const DEFAULT_SLIPPAGE_SCENARIOS = [0, 0.0002, 0.0005, 0.0008, 0.001, 0.0015] as const;

export function runSlippageSensitivity(input: {
  rows: OHLCVBar[];
  baseBacktestConfig?: Partial<BacktestOptions>;
  slippageScenarios?: readonly number[];
}): SlippageSensitivityResult {
  const scenarios = input.slippageScenarios ?? DEFAULT_SLIPPAGE_SCENARIOS;
  const scenarioResults = scenarios.map((slippagePct) => {
    const report = runBacktestFromOhlcv(input.rows, { ...input.baseBacktestConfig, slippagePct });
    return { slippagePct, report, netReturnAfterFunding: report.netReturnAfterFunding };
  });
  const firstNegative = scenarioResults.find((result) => result.netReturnAfterFunding <= 0);
  const breakEvenSlippage = firstNegative?.slippagePct ?? null;
  const baseReturn = scenarioResults[0]?.netReturnAfterFunding ?? 0;
  const worstReturn = scenarioResults.at(-1)?.netReturnAfterFunding ?? baseReturn;
  const deterioration = baseReturn === 0 ? (worstReturn < 0 ? 1 : 0) : Math.max(0, (baseReturn - worstReturn) / Math.abs(baseReturn));
  const slippageFragilityScore = Math.max(0, Math.min(1, deterioration));
  const verdict = breakEvenSlippage !== null && breakEvenSlippage <= 0.0005 ? "fragile" : slippageFragilityScore > 0.5 ? "watch" : "robust";
  return {
    scenarioResults,
    breakEvenSlippage,
    slippageFragilityScore,
    verdict
  };
}
