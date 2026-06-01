import { computeIndicators } from "./indicators.ts";
import type { OHLCVBar } from "./types.ts";

export type DatasetRegimeLabel =
  | "trend_up"
  | "trend_down"
  | "range"
  | "high_volatility"
  | "low_volatility"
  | "breakout"
  | "failed_breakout"
  | "panic_drop"
  | "rebound_after_crash"
  | "low_liquidity_proxy"
  | "mixed";

export interface RegimeSegmentFeatures {
  returnPct: number;
  realizedVolatility: number;
  maxDrawdown: number;
  volumeZScoreAvg: number;
  adxAvg: number;
  atrPctAvg: number;
  rangeCompression: number;
  breakoutFailureCount: number;
}

export interface RegimeSegment {
  datasetId: string;
  segmentId: string;
  startIndex: number;
  endIndex: number;
  startTime: number;
  endTime: number;
  regime: DatasetRegimeLabel;
  confidence: number;
  features: RegimeSegmentFeatures;
  notes: string[];
}

export interface RegimeDatasetLabelReport {
  datasetId: string;
  segments: RegimeSegment[];
  regimeDistribution: Record<string, number>;
  warnings: string[];
}

function avg(values: Array<number | null | undefined>): number {
  const clean = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return clean.length === 0 ? 0 : clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

function maxDrawdown(closes: number[]): number {
  let peak = closes[0] ?? 0;
  let max = 0;
  for (const close of closes) {
    peak = Math.max(peak, close);
    max = Math.max(max, peak > 0 ? (peak - close) / peak : 0);
  }
  return max;
}

function classify(features: RegimeSegmentFeatures): { regime: DatasetRegimeLabel; confidence: number; notes: string[] } {
  const notes: string[] = [];
  if (features.maxDrawdown > 0.08 && features.volumeZScoreAvg > 1) return { regime: "panic_drop", confidence: 0.82, notes: ["large drawdown with volume expansion"] };
  if (features.returnPct > 0.04 && features.maxDrawdown > 0.04) return { regime: "rebound_after_crash", confidence: 0.68, notes: ["positive recovery after material drawdown"] };
  if (features.breakoutFailureCount > 0) return { regime: "failed_breakout", confidence: 0.72, notes: ["breakout failed to hold segment range"] };
  if (features.atrPctAvg > 0.012 || features.realizedVolatility > 0.035) return { regime: "high_volatility", confidence: 0.74, notes: ["elevated volatility"] };
  if (features.atrPctAvg < 0.0025 && Math.abs(features.returnPct) < 0.01) return { regime: "low_volatility", confidence: 0.66, notes: ["compressed ATR percent"] };
  if (features.returnPct > 0.025 && features.adxAvg > 20) return { regime: "trend_up", confidence: 0.78, notes };
  if (features.returnPct < -0.025 && features.adxAvg > 20) return { regime: "trend_down", confidence: 0.78, notes };
  if (features.rangeCompression > 0.45 && Math.abs(features.returnPct) < 0.025) return { regime: "range", confidence: 0.7, notes };
  return { regime: "mixed", confidence: 0.45, notes: ["mixed feature profile"] };
}

export function labelRegimeSegments(input: {
  datasetId: string;
  rows: OHLCVBar[];
  windowSize?: number;
  stepSize?: number;
}): RegimeDatasetLabelReport {
  const windowSize = input.windowSize ?? 300;
  const stepSize = input.stepSize ?? windowSize;
  const indicators = computeIndicators(input.rows);
  const segments: RegimeSegment[] = [];

  for (let start = 0; start + Math.max(30, Math.min(windowSize, input.rows.length - start)) <= input.rows.length; start += stepSize) {
    const end = Math.min(input.rows.length - 1, start + windowSize - 1);
    if (end - start < 30) break;
    const rows = input.rows.slice(start, end + 1);
    const closes = rows.map((bar) => bar.close);
    const firstClose = closes[0] ?? 0;
    const lastClose = closes.at(-1) ?? firstClose;
    const high = Math.max(...rows.map((bar) => bar.high));
    const low = Math.min(...rows.map((bar) => bar.low));
    const segmentRange = high > 0 ? (high - low) / high : 0;
    const returnPct = firstClose > 0 ? (lastClose - firstClose) / firstClose : 0;
    const breakoutFailureCount = rows.filter((bar, index) => index > 10 && bar.high >= high * 0.995 && bar.close < high * 0.985).length;
    const features: RegimeSegmentFeatures = {
      returnPct,
      realizedVolatility: avg(indicators.realizedVolatility.slice(start, end + 1)),
      maxDrawdown: maxDrawdown(closes),
      volumeZScoreAvg: avg(indicators.volumeZScore.slice(start, end + 1)),
      adxAvg: avg(indicators.adx.slice(start, end + 1)),
      atrPctAvg: avg(indicators.atrPct.slice(start, end + 1)),
      rangeCompression: Math.max(0, 1 - segmentRange / 0.08),
      breakoutFailureCount
    };
    const classification = classify(features);
    segments.push({
      datasetId: input.datasetId,
      segmentId: `${input.datasetId}_segment_${segments.length}`,
      startIndex: start,
      endIndex: end,
      startTime: rows[0]?.timestamp ?? 0,
      endTime: rows.at(-1)?.timestamp ?? 0,
      regime: classification.regime,
      confidence: classification.confidence,
      features,
      notes: classification.notes
    });
    if (end === input.rows.length - 1) break;
  }

  const regimeDistribution: Record<string, number> = {};
  for (const segment of segments) regimeDistribution[segment.regime] = (regimeDistribution[segment.regime] ?? 0) + 1 / Math.max(1, segments.length);
  const warnings = Object.keys(regimeDistribution).length <= 1 ? ["insufficient_regime_diversity"] : [];
  return { datasetId: input.datasetId, segments, regimeDistribution, warnings };
}
