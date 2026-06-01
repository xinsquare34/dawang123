import type { FirstRealDatasetTrialResult } from "./firstRealDatasetTrial.ts";

export interface DatasetTrialPerformance {
  datasetId: string;
  symbol: string;
  timeframe: string;
  netReturnAfterCost: number;
  maxDrawdown: number;
  tcaFragility: "robust" | "sensitive" | "fragile" | "invalid";
  rebateDependencyScore: number;
  verdict: string;
}

export interface CrossDatasetStabilityReport {
  strategyName: string;
  strategyVersionId: string;
  datasetCount: number;
  passCount: number;
  failCount: number;
  positiveNetAfterCostCount: number;
  negativeNetAfterCostCount: number;
  averageNetReturn: number;
  medianNetReturn: number;
  returnDispersion: number;
  drawdownDispersion: number;
  tcaFragilityCount: number;
  rebateDependencyCount: number;
  stabilityScore: number;
  verdict: "pass" | "limited_scope" | "fragile" | "reject" | "needs_more_data";
  reasons: string[];
}

function avg(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function dispersion(values: number[]): number {
  const mean = avg(values);
  return Math.sqrt(avg(values.map((value) => (value - mean) ** 2)));
}

export function trialPerformanceFromFirstRealDatasetTrial(result: FirstRealDatasetTrialResult): DatasetTrialPerformance {
  return {
    datasetId: result.datasetManifest.datasetId,
    symbol: result.datasetManifest.symbol,
    timeframe: result.datasetManifest.timeframe,
    netReturnAfterCost: result.backtestReport.netReturnAfterFunding,
    maxDrawdown: result.backtestReport.maxDrawdown,
    tcaFragility: result.tcaReport.costFragility,
    rebateDependencyScore: result.backtestReport.rebateDependencyScore,
    verdict: result.verdict
  };
}

export function auditCrossDatasetStability(input: {
  strategyName: string;
  strategyVersionId: string;
  performances: DatasetTrialPerformance[];
}): CrossDatasetStabilityReport {
  const returns = input.performances.map((item) => item.netReturnAfterCost);
  const drawdowns = input.performances.map((item) => item.maxDrawdown);
  const positiveNetAfterCostCount = returns.filter((value) => value > 0).length;
  const negativeNetAfterCostCount = returns.filter((value) => value <= 0).length;
  const tcaFragilityCount = input.performances.filter((item) => item.tcaFragility === "fragile" || item.tcaFragility === "invalid").length;
  const rebateDependencyCount = input.performances.filter((item) => item.rebateDependencyScore > 0.5).length;
  const symbols = new Set(input.performances.map((item) => item.symbol));
  const timeframes = new Set(input.performances.map((item) => item.timeframe));
  const reasons: string[] = [];
  if (input.performances.length < 2) reasons.push("single_dataset_not_robust");
  if (negativeNetAfterCostCount > input.performances.length / 2) reasons.push("more_than_half_negative_after_cost");
  if (tcaFragilityCount > 0) reasons.push("tca_fragility_observed");
  if (rebateDependencyCount > 0) reasons.push("rebate_dependency_observed");
  if (dispersion(returns) > Math.max(0.05, Math.abs(avg(returns)) * 2)) reasons.push("return_dispersion_high");
  if (symbols.size <= 1 || timeframes.size <= 1) reasons.push("limited_symbol_or_timeframe_scope");
  const stabilityScore = Math.max(0, Math.min(100,
    100
    - (input.performances.length < 2 ? 35 : 0)
    - negativeNetAfterCostCount * 15
    - tcaFragilityCount * 20
    - rebateDependencyCount * 25
    - (dispersion(returns) > 0.08 ? 15 : 0)
  ));
  const verdict =
    input.performances.length === 0 ? "needs_more_data"
      : negativeNetAfterCostCount > input.performances.length / 2 || rebateDependencyCount > 0 ? "reject"
        : input.performances.length < 2 ? "needs_more_data"
          : tcaFragilityCount > 0 || reasons.includes("return_dispersion_high") ? "fragile"
            : reasons.includes("limited_symbol_or_timeframe_scope") ? "limited_scope"
              : "pass";
  return {
    strategyName: input.strategyName,
    strategyVersionId: input.strategyVersionId,
    datasetCount: input.performances.length,
    passCount: input.performances.filter((item) => item.verdict === "pass").length,
    failCount: input.performances.filter((item) => item.verdict === "blocked" || item.verdict === "reject").length,
    positiveNetAfterCostCount,
    negativeNetAfterCostCount,
    averageNetReturn: avg(returns),
    medianNetReturn: median(returns),
    returnDispersion: dispersion(returns),
    drawdownDispersion: dispersion(drawdowns),
    tcaFragilityCount,
    rebateDependencyCount,
    stabilityScore,
    verdict,
    reasons
  };
}
