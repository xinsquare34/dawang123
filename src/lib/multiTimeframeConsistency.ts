export interface TimeframePerformanceInput {
  timeframe: string;
  netReturnAfterCost: number;
  maxDrawdown: number;
  tradeCount: number;
  verdict: string;
}

export interface MultiTimeframeConsistencyReport {
  strategyName: string;
  symbol: string;
  timeframes: string[];
  resultsByTimeframe: TimeframePerformanceInput[];
  consistencyScore: number;
  conflictWarnings: string[];
  verdict: "pass" | "warning" | "needs_more_data" | "high_noise_risk";
}

export function auditMultiTimeframeConsistency(input: {
  strategyName: string;
  symbol: string;
  results: TimeframePerformanceInput[];
}): MultiTimeframeConsistencyReport {
  const conflictWarnings: string[] = [];
  const positive = input.results.filter((result) => result.netReturnAfterCost > 0).length;
  const negative = input.results.filter((result) => result.netReturnAfterCost <= 0).length;
  const hasShort = input.results.some((result) => result.timeframe === "1m" || result.timeframe === "5m");
  const hasHigher = input.results.some((result) => result.timeframe === "15m" || result.timeframe === "1h" || result.timeframe === "4h");
  if (input.results.length < 2) conflictWarnings.push("insufficient_timeframe_coverage");
  if (positive > 0 && negative > 0) conflictWarnings.push("timeframe_return_conflict");
  if (hasShort && !hasHigher && positive > 0) conflictWarnings.push("high_noise_risk_short_timeframe_only");
  const consistencyScore = Math.max(0, Math.min(100, 100 - conflictWarnings.length * 30 - negative * 15));
  const verdict =
    input.results.length < 2 ? "needs_more_data"
      : conflictWarnings.includes("high_noise_risk_short_timeframe_only") ? "high_noise_risk"
        : conflictWarnings.length > 0 ? "warning"
          : "pass";
  return {
    strategyName: input.strategyName,
    symbol: input.symbol,
    timeframes: input.results.map((result) => result.timeframe),
    resultsByTimeframe: input.results,
    consistencyScore,
    conflictWarnings,
    verdict
  };
}
