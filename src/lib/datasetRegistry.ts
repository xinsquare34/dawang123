import { join } from "node:path";
import { importOhlcvCsvFromFile } from "./csvImport.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import type { OHLCVBar } from "./types.ts";

export interface DatasetMeta {
  id: string;
  filename: string;
  symbol: string;
  timeframe: string;
  marketPattern: "trend_up" | "range" | "breakout_fail" | "high_volatility" | "trend_down";
  rowCount: number;
  synthetic: true;
  startTime: number | null;
  endTime: number | null;
  dataQualityScore: number;
}

interface DatasetDefinition {
  id: string;
  filename: string;
  symbol: string;
  timeframe: string;
  marketPattern: DatasetMeta["marketPattern"];
}

export const DATASET_FIXTURE_DEFINITIONS: DatasetDefinition[] = [
  { id: "trend_up_5m", filename: "sample_trend_up_5m.csv", symbol: "SYNTH-TREND-UP", timeframe: "5m", marketPattern: "trend_up" },
  { id: "range_5m", filename: "sample_range_5m.csv", symbol: "SYNTH-RANGE", timeframe: "5m", marketPattern: "range" },
  { id: "breakout_fail_5m", filename: "sample_breakout_fail_5m.csv", symbol: "SYNTH-BREAKOUT-FAIL", timeframe: "5m", marketPattern: "breakout_fail" },
  { id: "high_volatility_5m", filename: "sample_high_volatility_5m.csv", symbol: "SYNTH-HIGH-VOL", timeframe: "5m", marketPattern: "high_volatility" },
  { id: "trend_down_15m", filename: "sample_trend_down_15m.csv", symbol: "SYNTH-TREND-DOWN", timeframe: "15m", marketPattern: "trend_down" }
];

export function loadDatasetBars(datasetId: string, fixtureRoot = "data/fixtures"): OHLCVBar[] {
  const definition = DATASET_FIXTURE_DEFINITIONS.find((item) => item.id === datasetId);
  if (!definition) throw new Error(`Unknown dataset id: ${datasetId}`);
  return importOhlcvCsvFromFile(join(fixtureRoot, definition.filename), "synthetic_sample_csv").bars.map((bar) => ({
    ...bar,
    symbol: definition.symbol,
    timeframe: definition.timeframe
  }));
}

export function getDatasetRegistry(fixtureRoot = "data/fixtures"): DatasetMeta[] {
  return DATASET_FIXTURE_DEFINITIONS.map((definition) => {
    const bars = loadDatasetBars(definition.id, fixtureRoot);
    const quality = validateOHLCVData(bars);
    return {
      id: definition.id,
      filename: definition.filename,
      symbol: definition.symbol,
      timeframe: definition.timeframe,
      marketPattern: definition.marketPattern,
      rowCount: quality.rowCount,
      synthetic: true,
      startTime: quality.startTime,
      endTime: quality.endTime,
      dataQualityScore: quality.dataCompletenessScore
    };
  });
}
