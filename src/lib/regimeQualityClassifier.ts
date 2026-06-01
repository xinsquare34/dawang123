export interface RegimeQuality {
  regime: string;
  volatilityQuality: number;
  trendQuality: number;
  rangeQuality: number;
  breakoutQuality: number;
  liquidityProxy: number;
  failedBreakoutRisk: number;
  meanReversionRisk: number;
  mismatchRisk: "low" | "medium" | "high";
  score: number;
  verdict: "tradable_high_quality" | "tradable_small_size" | "observe_only" | "blocked";
  reasons: string[];
}

export function classifyRegimeQuality(input: {
  regime?: string;
  volatilityPct: number;
  trendStrength: number;
  rangeCompression: number;
  breakoutQuality: number;
  liquidityProxy: number;
  failedBreakoutRisk: number;
  meanReversionRisk?: number;
  mismatchRisk?: "low" | "medium" | "high";
}): RegimeQuality {
  const volatilityQuality = input.volatilityPct < 0.001 ? 15 : input.volatilityPct > 0.04 ? 25 : 80;
  const trendQuality = Math.max(0, Math.min(100, input.trendStrength * 100));
  const rangeQuality = Math.max(0, Math.min(100, input.rangeCompression * 100));
  const breakoutQuality = Math.max(0, Math.min(100, input.breakoutQuality * 100));
  const liquidityProxy = Math.max(0, Math.min(100, input.liquidityProxy * 100));
  const failedBreakoutRisk = Math.max(0, Math.min(100, input.failedBreakoutRisk * 100));
  const meanReversionRisk = Math.max(0, Math.min(100, (input.meanReversionRisk ?? 0.2) * 100));
  const mismatchRisk = input.mismatchRisk ?? "low";
  const reasons = [
    ...(failedBreakoutRisk >= 65 ? ["failed_breakout_risk_high"] : []),
    ...(liquidityProxy < 35 ? ["liquidity_proxy_bad"] : []),
    ...(volatilityQuality < 30 && input.volatilityPct > 0.04 && mismatchRisk === "high" ? ["volatility_too_high_with_mismatch"] : []),
    ...(volatilityQuality < 30 && input.volatilityPct < 0.001 ? ["volatility_too_low"] : [])
  ];
  const score = Math.round(volatilityQuality * 0.18 + trendQuality * 0.18 + rangeQuality * 0.08 + breakoutQuality * 0.24 + liquidityProxy * 0.18 + (100 - failedBreakoutRisk) * 0.12 + (100 - meanReversionRisk) * 0.02);
  const verdict: RegimeQuality["verdict"] =
    reasons.includes("failed_breakout_risk_high") || reasons.includes("liquidity_proxy_bad") || reasons.includes("volatility_too_high_with_mismatch") ? "blocked"
      : score >= 72 ? "tradable_high_quality"
        : score >= 58 ? "tradable_small_size"
          : "observe_only";
  return { regime: input.regime ?? "unknown", volatilityQuality, trendQuality, rangeQuality, breakoutQuality, liquidityProxy, failedBreakoutRisk, meanReversionRisk, mismatchRisk, score, verdict, reasons };
}
