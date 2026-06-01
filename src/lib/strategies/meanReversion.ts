import type { IndicatorFrame, MarketRegime, OHLCVBar, StrategySignal } from "../types.ts";

export interface MeanReversionParams {
  rsiLow: number;
  rsiHigh: number;
  vwapDeviationSigma: number;
  stopLossPct: number;
  takeProfitPct: number;
}

export const DEFAULT_MEAN_REVERSION_PARAMS: MeanReversionParams = {
  rsiLow: 30,
  rsiHigh: 70,
  vwapDeviationSigma: 1.5,
  stopLossPct: 0.012,
  takeProfitPct: 0.015
};

function reversalCandleLong(bars: OHLCVBar[], index: number): boolean {
  const current = bars[index];
  const previous = bars[index - 1];
  return Boolean(current && previous && current.close > current.open && current.close > previous.close);
}

function reversalCandleShort(bars: OHLCVBar[], index: number): boolean {
  const current = bars[index];
  const previous = bars[index - 1];
  return Boolean(current && previous && current.close < current.open && current.close < previous.close);
}

export function generateMeanReversionSignals(input: {
  bars: OHLCVBar[];
  indicators: IndicatorFrame;
  regimes: MarketRegime[];
  params?: Partial<MeanReversionParams>;
}): StrategySignal[] {
  const params = { ...DEFAULT_MEAN_REVERSION_PARAMS, ...input.params };
  const signals: StrategySignal[] = [];
  for (let index = 20; index < input.bars.length - 1; index += 1) {
    const regime = input.regimes[index];
    const bar = input.bars[index];
    if (!regime || !bar || regime.currentRegime !== "range" || regime.riskFlags.includes("panic")) continue;
    const rsi = input.indicators.rsi[index];
    const zScore = input.indicators.zScoreDistance[index];
    const lower = input.indicators.bollingerLower[index];
    const upper = input.indicators.bollingerUpper[index];
    const atrPct = input.indicators.atrPct[index];
    const prevAtrPct = input.indicators.atrPct[index - 5];
    if ([rsi, zScore, lower, upper, atrPct, prevAtrPct].some((value) => value === null || value === undefined)) continue;
    const atrStable = Math.abs(Number(atrPct) - Number(prevAtrPct)) < 0.004;
    const accelerating = Math.abs(input.indicators.return3[index] ?? 0) > 0.025;

    if (
      Number(rsi) < params.rsiLow &&
      bar.close <= Number(lower) * 1.003 &&
      Number(zScore) < -params.vwapDeviationSigma &&
      atrStable &&
      !accelerating &&
      reversalCandleLong(input.bars, index)
    ) {
      signals.push({
        barIndex: index,
        side: "long",
        action: "simulate_observe",
        strategyId: "range_mean_reversion",
        confidence: 0.72,
        reason: "range regime, oversold RSI, lower band proximity, VWAP deviation, and reversal candle"
      });
    }

    if (
      Number(rsi) > params.rsiHigh &&
      bar.close >= Number(upper) * 0.997 &&
      Number(zScore) > params.vwapDeviationSigma &&
      atrStable &&
      !accelerating &&
      reversalCandleShort(input.bars, index)
    ) {
      signals.push({
        barIndex: index,
        side: "short",
        action: "simulate_observe",
        strategyId: "range_mean_reversion",
        confidence: 0.72,
        reason: "range regime, overbought RSI, upper band proximity, VWAP deviation, and reversal candle"
      });
    }
  }
  return signals;
}
