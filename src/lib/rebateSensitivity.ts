import { runBacktestFromOhlcv } from "./backtest.ts";
import type { BacktestOptions, OHLCVBar, PerformanceReport } from "./types.ts";

export interface RebateSensitivityPoint {
  rebateRate: number;
  report: PerformanceReport;
  netReturnAfterFunding: number;
}

export interface RebateSensitivityResult {
  withRebateResults: RebateSensitivityPoint[];
  withoutRebateResult: RebateSensitivityPoint;
  rebateBreakEvenPoint: number | null;
  rebateDependencyCurve: Array<{ rebateRate: number; netReturnAfterFunding: number }>;
  verdict: "rebate_independent" | "rebate_sensitive_watch" | "rebate_dependent_reject";
}

export const DEFAULT_REBATE_RATES = [0, 0.2, 0.4, 0.6, 0.8] as const;

export function runRebateSensitivity(input: {
  rows: OHLCVBar[];
  baseBacktestConfig?: Partial<BacktestOptions>;
  rebateRates?: readonly number[];
}): RebateSensitivityResult {
  const rebateRates = input.rebateRates ?? DEFAULT_REBATE_RATES;
  const withRebateResults = rebateRates.map((rebateRate) => {
    const report = runBacktestFromOhlcv(input.rows, { ...input.baseBacktestConfig, rebateRate });
    return { rebateRate, report, netReturnAfterFunding: report.netReturnAfterFunding };
  });
  const withoutRebateResult = withRebateResults[0] ?? {
    rebateRate: 0,
    report: runBacktestFromOhlcv(input.rows, { ...input.baseBacktestConfig, rebateRate: 0 }),
    netReturnAfterFunding: 0
  };
  const breakEven = withRebateResults.find((result) => result.netReturnAfterFunding > 0)?.rebateRate ?? null;
  const resultAtSixty = withRebateResults.find((result) => result.rebateRate >= 0.6);
  const verdict =
    withoutRebateResult.netReturnAfterFunding > 0
      ? "rebate_independent"
      : breakEven !== null && breakEven >= 0.6 && (resultAtSixty?.netReturnAfterFunding ?? 0) > 0
        ? "rebate_dependent_reject"
        : "rebate_sensitive_watch";
  return {
    withRebateResults,
    withoutRebateResult,
    rebateBreakEvenPoint: breakEven,
    rebateDependencyCurve: withRebateResults.map((result) => ({
      rebateRate: result.rebateRate,
      netReturnAfterFunding: result.netReturnAfterFunding
    })),
    verdict
  };
}
