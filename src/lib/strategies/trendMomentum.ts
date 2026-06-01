import { evaluateBreakoutQuality } from "./breakoutQualityFilter.ts";
import type { IndicatorFrame, MarketRegime, OHLCVBar, StrategySignal } from "../types.ts";

export interface TrendMomentumParams {
  emaFast: 10 | 20;
  emaSlow: 50 | 100;
  adxThreshold: number;
  volumeRatioThreshold: number;
  stopLossPct: number;
  takeProfitPct: number;
}

export const DEFAULT_TREND_PARAMS: TrendMomentumParams = {
  emaFast: 20,
  emaSlow: 50,
  adxThreshold: 20,
  volumeRatioThreshold: 1.3,
  stopLossPct: 0.012,
  takeProfitPct: 0.025
};

function previousHigh(bars: OHLCVBar[], index: number, lookback: number): number {
  return Math.max(...bars.slice(Math.max(0, index - lookback), index).map((bar) => bar.high));
}

function previousLow(bars: OHLCVBar[], index: number, lookback: number): number {
  return Math.min(...bars.slice(Math.max(0, index - lookback), index).map((bar) => bar.low));
}

export function finalTrendStopLossPct(atrPct: number | null, defaultStopLossPct = 0.012): number {
  const atrStop = 1.5 * Math.max(atrPct ?? 0, 0);
  return Math.min(Math.max(defaultStopLossPct, atrStop), 0.025);
}

export function generateTrendMomentumSignals(input: {
  bars: OHLCVBar[];
  indicators: IndicatorFrame;
  regimes: MarketRegime[];
  params?: Partial<TrendMomentumParams>;
}): StrategySignal[] {
  const params = { ...DEFAULT_TREND_PARAMS, ...input.params };
  const fast = params.emaFast === 10 ? input.indicators.ema10 : input.indicators.ema20;
  const slow = params.emaSlow === 50 ? input.indicators.ema50 : input.indicators.ema200;
  const signals: StrategySignal[] = [];

  for (let index = 20; index < input.bars.length - 1; index += 1) {
    const bar = input.bars[index];
    const regime = input.regimes[index];
    if (!bar || !regime) continue;
    const fastValue = fast[index];
    const slowValue = slow[index];
    const ema20 = input.indicators.ema20[index];
    const slope = input.indicators.ema20Slope[index];
    const adx = input.indicators.adx[index];
    const return20 = input.indicators.return20[index];
    const volumeRatio = input.indicators.volumeRatio[index];
    const rsi = input.indicators.rsi[index];
    if ([fastValue, slowValue, ema20, slope, adx, return20, volumeRatio, rsi].some((value) => value === null)) continue;

    const longBreak = bar.close > previousHigh(input.bars, index, 20);
    const shortBreak = bar.close < previousLow(input.bars, index, 20);
    const quality = evaluateBreakoutQuality({
      priceBreakScore: longBreak || shortBreak ? 0.8 : 0.3,
      volumeScore: Math.min(1, Number(volumeRatio) / 2),
      trendScore: Math.min(1, Number(adx) / 35),
      retestScore: 0.45,
      spreadSlippageScore: 1 - Math.min(1, (input.indicators.estimatedSlippagePct[index] ?? 0.001) / 0.002),
      longUpperWick: (input.indicators.wickRatio[index] ?? 0) > 0.7,
      volumeSpikeNoContinuation: (input.indicators.volumeRatio[index] ?? 0) > 2.5 && Math.abs(input.indicators.return3[index] ?? 0) < 0.003
    });

    const allowLong =
      (regime.currentRegime === "trend_up" || regime.currentRegime === "confirmed_breakout") &&
      Number(fastValue) > Number(slowValue) &&
      bar.close > Number(ema20) &&
      Number(slope) > 0 &&
      Number(adx) > params.adxThreshold &&
      Number(return20) > 0 &&
      Number(volumeRatio) > params.volumeRatioThreshold &&
      Number(rsi) >= 45 &&
      Number(rsi) <= 70 &&
      longBreak;

    const allowShort =
      (regime.currentRegime === "trend_down" || regime.currentRegime === "confirmed_breakdown") &&
      Number(fastValue) < Number(slowValue) &&
      bar.close < Number(ema20) &&
      Number(slope) < 0 &&
      Number(adx) > params.adxThreshold &&
      Number(return20) < 0 &&
      Number(volumeRatio) > params.volumeRatioThreshold &&
      Number(rsi) >= 30 &&
      Number(rsi) <= 55 &&
      shortBreak;

    if (allowLong || allowShort) {
      signals.push({
        barIndex: index,
        side: allowLong ? "long" : "short",
        action: quality.action === "allow_observe" ? "simulate_observe" : quality.action,
        strategyId: "trend_momentum",
        confidence: Math.min(0.95, 0.55 + quality.score * 0.35),
        reason: quality.reasons.length > 0 ? quality.reasons.join("; ") : "trend momentum confluence with breakout quality gate"
      });
    }
  }

  return signals;
}
