import type { IndicatorFrame, OHLCVBar } from "./types.ts";

function emptySeries(length: number): Array<number | null> {
  return Array.from({ length }, () => null);
}

function round(value: number): number {
  return Number.isFinite(value) ? Math.round(value * 1e8) / 1e8 : 0;
}

export function sma(values: number[], period: number): Array<number | null> {
  const result = emptySeries(values.length);
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) {
    sum += values[index] ?? 0;
    if (index >= period) sum -= values[index - period] ?? 0;
    if (index >= period - 1) result[index] = round(sum / period);
  }
  return result;
}

export function rollingStd(values: number[], period: number): Array<number | null> {
  const result = emptySeries(values.length);
  for (let index = period - 1; index < values.length; index += 1) {
    const window = values.slice(index - period + 1, index + 1);
    const mean = window.reduce((sum, value) => sum + value, 0) / period;
    const variance = window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / period;
    result[index] = round(Math.sqrt(variance));
  }
  return result;
}

export function ema(values: number[], period: number): Array<number | null> {
  const result = emptySeries(values.length);
  const multiplier = 2 / (period + 1);
  let previous: number | null = null;
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index] ?? 0;
    if (index === period - 1) {
      const seed = values.slice(0, period).reduce((sum, item) => sum + item, 0) / period;
      previous = seed;
      result[index] = round(seed);
      continue;
    }
    if (index >= period && previous !== null) {
      previous = value * multiplier + previous * (1 - multiplier);
      result[index] = round(previous);
    }
  }
  return result;
}

export function rateOfChange(values: number[], period: number): Array<number | null> {
  const result = emptySeries(values.length);
  for (let index = period; index < values.length; index += 1) {
    const previous = values[index - period];
    const current = values[index];
    if (previous && current !== undefined) result[index] = round((current - previous) / previous);
  }
  return result;
}

export function rsi(values: number[], period = 14): Array<number | null> {
  const result = emptySeries(values.length);
  let avgGain = 0;
  let avgLoss = 0;
  for (let index = 1; index < values.length; index += 1) {
    const change = (values[index] ?? 0) - (values[index - 1] ?? 0);
    const gain = Math.max(0, change);
    const loss = Math.max(0, -change);
    if (index <= period) {
      avgGain += gain;
      avgLoss += loss;
      if (index === period) {
        avgGain /= period;
        avgLoss /= period;
      }
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    if (index >= period) {
      if (avgLoss === 0) result[index] = 100;
      else {
        const rs = avgGain / avgLoss;
        result[index] = round(100 - 100 / (1 + rs));
      }
    }
  }
  return result;
}

export function macdHistogram(values: number[], fast = 12, slow = 26, signal = 9): Array<number | null> {
  const fastEma = ema(values, fast);
  const slowEma = ema(values, slow);
  const macd = values.map((_, index) => {
    const fastValue = fastEma[index];
    const slowValue = slowEma[index];
    return fastValue == null || slowValue == null ? 0 : fastValue - slowValue;
  });
  const signalLine = ema(macd, signal);
  return macd.map((value, index) => {
    const signalValue = signalLine[index];
    return signalValue == null || (fastEma[index] == null || slowEma[index] == null) ? null : round(value - signalValue);
  });
}

export function trueRange(bars: OHLCVBar[]): number[] {
  return bars.map((bar, index) => {
    const previousClose = bars[index - 1]?.close ?? bar.close;
    return Math.max(bar.high - bar.low, Math.abs(bar.high - previousClose), Math.abs(bar.low - previousClose));
  });
}

export function atr(bars: OHLCVBar[], period = 14): Array<number | null> {
  return ema(trueRange(bars), period);
}

export function adx(bars: OHLCVBar[], period = 14): Array<number | null> {
  const plusDm: number[] = [0];
  const minusDm: number[] = [0];
  const tr = trueRange(bars);
  for (let index = 1; index < bars.length; index += 1) {
    const current = bars[index];
    const previous = bars[index - 1];
    if (!current || !previous) continue;
    const upMove = current.high - previous.high;
    const downMove = previous.low - current.low;
    plusDm[index] = upMove > downMove && upMove > 0 ? upMove : 0;
    minusDm[index] = downMove > upMove && downMove > 0 ? downMove : 0;
  }
  const trEma = ema(tr, period);
  const plusEma = ema(plusDm, period);
  const minusEma = ema(minusDm, period);
  const dx = bars.map((_, index) => {
    const trValue = trEma[index];
    const plusValue = plusEma[index];
    const minusValue = minusEma[index];
    if (!trValue || plusValue == null || minusValue == null) return 0;
    const plusDi = (100 * plusValue) / trValue;
    const minusDi = (100 * minusValue) / trValue;
    const denominator = plusDi + minusDi;
    return denominator === 0 ? 0 : (100 * Math.abs(plusDi - minusDi)) / denominator;
  });
  return ema(dx, period);
}

export function realizedVolatility(values: number[], period = 20): Array<number | null> {
  const returns = values.map((value, index) => {
    const previous = values[index - 1];
    return previous ? Math.log(value / previous) : 0;
  });
  const std = rollingStd(returns, period);
  return std.map((value) => (value === null ? null : round(value * Math.sqrt(period))));
}

export function rollingVwap(bars: OHLCVBar[], period = 20): Array<number | null> {
  const result = emptySeries(bars.length);
  for (let index = period - 1; index < bars.length; index += 1) {
    let pv = 0;
    let volume = 0;
    for (let cursor = index - period + 1; cursor <= index; cursor += 1) {
      const bar = bars[cursor];
      if (!bar) continue;
      const typical = (bar.high + bar.low + bar.close) / 3;
      pv += typical * bar.volume;
      volume += bar.volume;
    }
    result[index] = volume === 0 ? null : round(pv / volume);
  }
  return result;
}

export function computeIndicators(bars: OHLCVBar[], btcCloses?: number[], ethCloses?: number[]): IndicatorFrame {
  const closes = bars.map((bar) => bar.close);
  const volumes = bars.map((bar) => bar.volume);
  const ema10 = ema(closes, 10);
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, 200);
  const ema20Slope = ema20.map((value, index) => {
    const previous = ema20[index - 3];
    return value === null || previous === null || previous === undefined ? null : round((value - previous) / previous);
  });
  const atrValues = atr(bars, 14);
  const volumeMA20 = sma(volumes, 20);
  const volumeStd20 = rollingStd(volumes, 20);
  const vwap = rollingVwap(bars, 20);
  const bollingerMid = sma(closes, 20);
  const closeStd20 = rollingStd(closes, 20);
  const estimatedSlippagePct = bars.map((bar) => {
    const spreadPct = bar.spreadPct ?? (bar.spread && bar.close ? bar.spread / bar.close : 0.0004);
    const volumePenalty = bar.volume <= 0 ? 0.003 : Math.min(0.003, 1 / Math.sqrt(bar.volume) / 100);
    return round(spreadPct / 2 + volumePenalty);
  });

  return {
    ema10,
    ema20,
    ema50,
    ema200,
    ema20Slope,
    adx: adx(bars, 14),
    rsi: rsi(closes, 14),
    roc: rateOfChange(closes, 10),
    macdHistogram: macdHistogram(closes),
    return3: rateOfChange(closes, 3),
    return5: rateOfChange(closes, 5),
    return10: rateOfChange(closes, 10),
    return20: rateOfChange(closes, 20),
    atr: atrValues,
    atrPct: atrValues.map((value, index) => (value === null ? null : round(value / (closes[index] ?? 1)))),
    realizedVolatility: realizedVolatility(closes, 20),
    candleRange: bars.map((bar) => round((bar.high - bar.low) / bar.close)),
    wickRatio: bars.map((bar) => {
      const range = bar.high - bar.low;
      const body = Math.abs(bar.close - bar.open);
      return range === 0 ? 0 : round((range - body) / range);
    }),
    bodyRatio: bars.map((bar) => {
      const range = bar.high - bar.low;
      return range === 0 ? 0 : round(Math.abs(bar.close - bar.open) / range);
    }),
    volumeMA20,
    volumeZScore: volumes.map((volume, index) => {
      const mean = volumeMA20[index];
      const std = volumeStd20[index];
      return mean == null || !std ? null : round((volume - mean) / std);
    }),
    volumeRatio: volumes.map((volume, index) => {
      const mean = volumeMA20[index];
      return mean == null || mean === 0 ? null : round(volume / mean);
    }),
    abnormalVolumeFlag: volumes.map((_, index) => {
      const ratio = volumeMA20[index] ? (volumes[index] ?? 0) / Number(volumeMA20[index]) : 0;
      return ratio > 3;
    }),
    vwap,
    vwapDeviation: closes.map((close, index) => {
      const value = vwap[index];
      return value == null ? null : round((close - value) / value);
    }),
    bollingerUpper: closes.map((_, index) => {
      const mid = bollingerMid[index];
      const std = closeStd20[index];
      return mid == null || std == null ? null : round(mid + 2 * std);
    }),
    bollingerMid,
    bollingerLower: closes.map((_, index) => {
      const mid = bollingerMid[index];
      const std = closeStd20[index];
      return mid == null || std == null ? null : round(mid - 2 * std);
    }),
    zScoreDistance: closes.map((close, index) => {
      const mid = bollingerMid[index];
      const std = closeStd20[index];
      return mid == null || !std ? null : round((close - mid) / std);
    }),
    relativeStrengthVsBTC: closes.map((close, index) => {
      const btc = btcCloses?.[index];
      const previousClose = closes[index - 1];
      const previousBtc = btcCloses?.[index - 1];
      return btc && previousClose && previousBtc ? round(close / previousClose - btc / previousBtc) : null;
    }),
    relativeStrengthVsETH: closes.map((close, index) => {
      const eth = ethCloses?.[index];
      const previousClose = closes[index - 1];
      const previousEth = ethCloses?.[index - 1];
      return eth && previousClose && previousEth ? round(close / previousClose - eth / previousEth) : null;
    }),
    spreadPct: bars.map((bar) => bar.spreadPct ?? (bar.spread && bar.close ? round(bar.spread / bar.close) : null)),
    bidDepth: bars.map((bar) => bar.bidSizeLevels?.reduce((sum, value) => sum + value, 0) ?? null),
    askDepth: bars.map((bar) => bar.askSizeLevels?.reduce((sum, value) => sum + value, 0) ?? null),
    orderBookImbalance: bars.map((bar) => bar.orderBookImbalance ?? null),
    cancellationRate: bars.map((bar) => bar.cancellationRate ?? null),
    liquidityVacuumScore: bars.map((bar, index) => {
      const spreadPct = bar.spreadPct ?? 0.0004;
      const volumeRatio = volumeMA20[index] ? bar.volume / Number(volumeMA20[index]) : 1;
      const cancellation = bar.cancellationRate ?? 0;
      return round(Math.min(1, spreadPct * 20 + Math.max(0, 1 - volumeRatio) * 0.5 + cancellation * 0.5));
    }),
    estimatedSlippagePct
  };
}
