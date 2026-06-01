export interface FifteenMinuteFirstSelection {
  symbol: string;
  timeframe: string;
  role: "primary_15m" | "diagnostic_5m" | "unsupported";
  minLookbackBars: number;
  stepBars: number;
  maxHoldBars: number;
  expectedTradeFrequency: "very_low" | "low" | "diagnostic_only";
  verdict: "primary_allowed" | "diagnostic_only" | "blocked";
  reasons: string[];
}

export function selectFifteenMinuteFirst(input: { symbol: string; timeframe: string; rowCount: number }): FifteenMinuteFirstSelection {
  const supportedSymbol = input.symbol === "BTCUSDT" || input.symbol === "ETHUSDT";
  const role = !supportedSymbol ? "unsupported" : input.timeframe === "15m" ? "primary_15m" : input.timeframe === "5m" ? "diagnostic_5m" : "unsupported";
  const reasons = [
    ...(supportedSymbol ? [] : ["unsupported_symbol"]),
    ...(input.rowCount < 500 ? ["row_count_low"] : []),
    ...(role === "diagnostic_5m" ? ["five_minute_noise_diagnostic_only"] : []),
    ...(role === "unsupported" && supportedSymbol ? ["unsupported_timeframe"] : [])
  ];
  const verdict: FifteenMinuteFirstSelection["verdict"] = role === "primary_15m" && input.rowCount >= 500 ? "primary_allowed" : role === "diagnostic_5m" ? "diagnostic_only" : "blocked";
  return {
    symbol: input.symbol,
    timeframe: input.timeframe,
    role,
    minLookbackBars: role === "primary_15m" ? 48 : 72,
    stepBars: role === "primary_15m" ? 20 : 48,
    maxHoldBars: role === "primary_15m" ? 18 : 12,
    expectedTradeFrequency: role === "primary_15m" ? "very_low" : role === "diagnostic_5m" ? "diagnostic_only" : "diagnostic_only",
    verdict,
    reasons
  };
}
