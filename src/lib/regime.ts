import type { IndicatorFrame, MarketRegime, OHLCVBar, RegimeName } from "./types.ts";

function value(series: Array<number | null>, index: number): number | null {
  return series[index] ?? null;
}

export function detectMarketRegime(bars: OHLCVBar[], indicators: IndicatorFrame, index = bars.length - 1): MarketRegime {
  const close = bars[index]?.close ?? 0;
  const ema20 = value(indicators.ema20, index);
  const ema50 = value(indicators.ema50, index);
  const ema20Slope = value(indicators.ema20Slope, index);
  const adx = value(indicators.adx, index);
  const atrPct = value(indicators.atrPct, index);
  const volumeRatio = value(indicators.volumeRatio, index);
  const zScore = value(indicators.zScoreDistance, index);
  const wickRatio = value(indicators.wickRatio, index);
  const bodyRatio = value(indicators.bodyRatio, index);
  const liquidityVacuum = value(indicators.liquidityVacuumScore, index);
  const spreadPct = value(indicators.spreadPct, index);
  const return20 = value(indicators.return20, index);
  const previousReturn5 = value(indicators.return5, Math.max(0, index - 1));
  const currentReturn3 = value(indicators.return3, index);

  const riskFlags: string[] = [];
  let regime: RegimeName = "unknown";
  let confidence = 0.3;
  let reason = "insufficient confluence";

  if ((spreadPct !== null && spreadPct > 0.0015) || (liquidityVacuum !== null && liquidityVacuum > 0.65)) {
    regime = "low_liquidity";
    confidence = 0.85;
    riskFlags.push("low_liquidity");
    reason = "spread or liquidity vacuum score is elevated";
  } else if ((return20 !== null && return20 < -0.07) && (volumeRatio ?? 0) > 2 && (atrPct ?? 0) > 0.01 && (bodyRatio ?? 0) > 0.6) {
    regime = "panic";
    confidence = 0.88;
    riskFlags.push("panic", "new_entries_blocked");
    reason = "large drawdown, volume spike, ATR expansion, and wide candle body";
  } else if ((previousReturn5 ?? 0) < -0.04 && (currentReturn3 ?? 0) > 0.025 && (atrPct ?? 0) > 0.008) {
    regime = "rebound_after_crash";
    confidence = 0.75;
    riskFlags.push("rebound_chase_blocked");
    reason = "sharp previous drop followed by high-volatility recovery";
  } else if (ema20 !== null && ema50 !== null && adx !== null && ema20Slope !== null && ema20 > ema50 && close > ema20 && adx > 20 && ema20Slope > 0) {
    regime = "trend_up";
    confidence = 0.82;
    reason = "EMA20 above EMA50, price above EMA20, ADX above 20, and positive EMA20 slope";
  } else if (ema20 !== null && ema50 !== null && adx !== null && ema20Slope !== null && ema20 < ema50 && close < ema20 && adx > 20 && ema20Slope < 0) {
    regime = "trend_down";
    confidence = 0.82;
    reason = "EMA20 below EMA50, price below EMA20, ADX above 20, and negative EMA20 slope";
  } else if ((adx ?? 100) < 18 && Math.abs(zScore ?? 99) < 1.4 && (atrPct ?? 0) < 0.01) {
    regime = "range";
    confidence = 0.74;
    reason = "low ADX, VWAP/Bollinger oscillation, and stable ATR";
  } else if ((atrPct ?? 0) > 0.012) {
    regime = "high_volatility";
    confidence = 0.65;
    riskFlags.push("high_volatility");
    reason = "ATR percent is elevated without clean trend confirmation";
  } else if ((atrPct ?? 1) < 0.0025) {
    regime = "low_volatility";
    confidence = 0.65;
    reason = "ATR percent is compressed";
  } else if ((wickRatio ?? 0) > 0.75 && (volumeRatio ?? 0) > 1.8) {
    regime = "failed_breakout";
    confidence = 0.7;
    riskFlags.push("fake_breakout_risk");
    reason = "long wick and volume spike indicate failed breakout risk";
  }

  return {
    currentRegime: regime,
    confidence,
    allowedStrategies: allowedStrategies(regime),
    blockedStrategies: blockedStrategies(regime),
    riskFlags,
    reason
  };
}

function allowedStrategies(regime: RegimeName): string[] {
  if (regime === "range") return ["range_mean_reversion"];
  if (regime === "trend_up" || regime === "trend_down" || regime === "confirmed_breakout" || regime === "confirmed_breakdown") return ["trend_momentum"];
  if (regime === "breakout") return ["breakout_quality_filter"];
  if (regime === "high_volatility") return ["hedge_vol_capture_observe"];
  return [];
}

function blockedStrategies(regime: RegimeName): string[] {
  if (regime === "panic" || regime === "news_shock") return ["new_simulated_entries", "trend_momentum", "range_mean_reversion", "hedge_vol_capture"];
  if (regime === "low_liquidity") return ["hedge_vol_capture", "breakout_chase"];
  if (regime === "rebound_after_crash") return ["trend_momentum_chase"];
  return [];
}
