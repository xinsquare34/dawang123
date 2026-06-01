import { basename } from "node:path";
import { parseOhlcvCsv } from "./csvImport.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import type { DataQualityReport, OHLCVBar } from "./types.ts";

export type OfflineSchemaType = "binance_ohlcv" | "generic_ohlcv" | "extended_ohlcv" | "orderbook_placeholder" | "unknown";

export interface OfflineDataImportResult {
  datasetId: string;
  filename: string;
  symbol: string;
  timeframe: string;
  sourceLabel: string;
  rowCount: number;
  startTime: number | null;
  endTime: number | null;
  schemaType: OfflineSchemaType;
  hasExtendedFields: boolean;
  dataQualityReport: DataQualityReport;
  warnings: string[];
  verdict: "pass" | "warning" | "reject" | "sample_too_small_for_short_term_validation";
  rows: OHLCVBar[];
}

export interface OfflineDataImportOptions {
  filename?: string | undefined;
  symbol?: string | undefined;
  timeframe?: string | undefined;
  sourceLabel?: string | undefined;
}

function stableId(input: string): string {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `offline_${(hash >>> 0).toString(16)}`;
}

function detectSchema(headers: string[]): OfflineSchemaType {
  const headerSet = new Set(headers);
  if (headerSet.has("bidPrice") || headerSet.has("askPrice") || headerSet.has("bidSize") || headerSet.has("askSize")) return "orderbook_placeholder";
  const extended = ["quoteVolume", "trades", "takerBuyBaseVolume", "takerBuyQuoteVolume", "takerBuyVolume"].some((field) => headerSet.has(field));
  if (extended) return "extended_ohlcv";
  if (headerSet.has("openTime") || headerSet.has("closeTime")) return "binance_ohlcv";
  if (["timestamp", "open", "high", "low", "close", "volume"].every((field) => headerSet.has(field))) return "generic_ohlcv";
  return "unknown";
}

function normalizeBinanceCsv(csvText: string): string {
  const lines = csvText.trim().split(/\r?\n/);
  const headers = (lines[0] ?? "").split(",").map((item) => item.trim());
  if (!headers.includes("openTime")) return csvText;
  const normalizedHeaders = headers.map((header) => (header === "openTime" ? "timestamp" : header));
  return [normalizedHeaders.join(","), ...lines.slice(1)].join("\n");
}

export function importOfflineMarketData(csvText: string, options: OfflineDataImportOptions = {}): OfflineDataImportResult {
  const filename = options.filename ?? "offline_import.csv";
  const rawHeaders = (csvText.trim().split(/\r?\n/)[0] ?? "").split(",").map((item) => item.trim());
  const schemaType = detectSchema(rawHeaders);
  const normalizedCsv = normalizeBinanceCsv(csvText);
  const parsed = parseOhlcvCsv(normalizedCsv, "local_csv");
  const rows = parsed.bars.map((bar) => ({
    ...bar,
    symbol: options.symbol ?? bar.symbol,
    timeframe: options.timeframe ?? bar.timeframe
  }));
  const quality = validateOHLCVData(rows);
  const warnings = parsed.issues.map((issue) => issue.message);
  if ((options.sourceLabel ?? "unknown") === "unknown") warnings.push("source_label_unknown");
  if (rows.length < 2000) warnings.push("sample_too_small_for_short_term_validation");
  if (!options.symbol && rows.every((bar) => !bar.symbol)) warnings.push("symbol_missing_manual_fill_required");
  if (!options.timeframe && rows.every((bar) => !bar.timeframe)) warnings.push("timeframe_missing_manual_fill_required");
  if (schemaType === "orderbook_placeholder") warnings.push("orderbook_schema_placeholder_not_supported_for_backtest");
  const symbol = options.symbol ?? rows[0]?.symbol ?? "UNKNOWN";
  const timeframe = options.timeframe ?? rows[0]?.timeframe ?? "UNKNOWN";
  const hasExtendedFields = rows.some((bar) => bar.quoteVolume !== undefined || bar.trades !== undefined || bar.takerBuyVolume !== undefined);
  const verdict =
    quality.verdict === "reject" || parsed.issues.length > 0
      ? "reject"
      : rows.length < 2000
        ? "sample_too_small_for_short_term_validation"
        : warnings.length > 0
          ? "warning"
          : "pass";

  return {
    datasetId: stableId(`${filename}:${symbol}:${timeframe}:${rows.length}`),
    filename: basename(filename),
    symbol,
    timeframe,
    sourceLabel: options.sourceLabel ?? "unknown",
    rowCount: rows.length,
    startTime: quality.startTime,
    endTime: quality.endTime,
    schemaType,
    hasExtendedFields,
    dataQualityReport: quality,
    warnings,
    verdict,
    rows
  };
}
