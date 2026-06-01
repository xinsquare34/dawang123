import type { OHLCVBar } from "./types.ts";

export type NormalizationVerdict = "ready_to_normalize" | "needs_manual_mapping" | "blocked";

export interface OfflineCsvNormalizationPreview {
  originalColumns: string[];
  detectedSchema: "generic_ohlcv" | "alias_ohlcv" | "extended_ohlcv" | "unknown";
  columnMapping: Record<string, string>;
  missingRequiredFields: string[];
  optionalFieldsDetected: string[];
  timestampFormat: "milliseconds" | "seconds" | "iso8601" | "unknown";
  sampleRows: Array<Record<string, string>>;
  normalizedPreviewRows: OHLCVBar[];
  warnings: string[];
  blockingReasons: string[];
  verdict: NormalizationVerdict;
}

const REQUIRED_FIELDS = ["timestamp", "open", "high", "low", "close", "volume"] as const;
const OPTIONAL_FIELDS = ["quoteVolume", "trades", "takerBuyBaseVolume", "takerBuyQuoteVolume"] as const;

const COLUMN_ALIASES: Record<string, readonly string[]> = {
  timestamp: ["timestamp", "time", "openTime", "date", "datetime"],
  open: ["open", "o"],
  high: ["high", "h"],
  low: ["low", "l"],
  close: ["close", "c"],
  volume: ["volume", "vol", "v"],
  quoteVolume: ["quoteVolume", "quoteAssetVolume", "quote_volume"],
  trades: ["trades", "numberOfTrades", "tradeCount"],
  takerBuyBaseVolume: ["takerBuyBaseVolume", "taker_buy_base", "takerBuyVolume"],
  takerBuyQuoteVolume: ["takerBuyQuoteVolume", "taker_buy_quote"]
};

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === "\"" && next === "\"") {
      current += "\"";
      index += 1;
      continue;
    }
    if (char === "\"") {
      inQuotes = !inQuotes;
      continue;
    }
    if (char === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function parseCsvRows(csvText: string): { headers: string[]; rows: Array<Record<string, string>>; rowWidthWarnings: string[] } {
  const normalized = csvText.trim();
  if (normalized.length === 0) return { headers: [], rows: [], rowWidthWarnings: ["empty_csv"] };
  const lines = normalized.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const headers = parseCsvLine(lines[0] ?? "").map((header) => header.trim());
  const rowWidthWarnings: string[] = [];
  const rows = lines.slice(1).map((line, index) => {
    const cells = parseCsvLine(line);
    if (cells.length !== headers.length) rowWidthWarnings.push(`row_width_mismatch:${index + 2}`);
    const row: Record<string, string> = {};
    headers.forEach((header, cellIndex) => {
      row[header] = cells[cellIndex] ?? "";
    });
    return row;
  });
  return { headers, rows, rowWidthWarnings };
}

function canonicalHeader(header: string): string {
  return header.trim().toLowerCase();
}

export function buildColumnMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const normalizedHeaders = headers.map((header) => ({ original: header, normalized: canonicalHeader(header) }));
  for (const [canonical, aliases] of Object.entries(COLUMN_ALIASES)) {
    const aliasSet = new Set(aliases.map((alias) => alias.toLowerCase()));
    const matches = normalizedHeaders.filter((header) => aliasSet.has(header.normalized));
    if (matches.length === 1) mapping[canonical] = matches[0]!.original;
  }
  return mapping;
}

function timestampFormat(raw: string): OfflineCsvNormalizationPreview["timestampFormat"] {
  const numeric = Number(raw);
  if (Number.isFinite(numeric)) {
    if (Math.abs(numeric) >= 1_000_000_000_000) return "milliseconds";
    if (Math.abs(numeric) >= 1_000_000_000) return "seconds";
    return "unknown";
  }
  return Number.isFinite(Date.parse(raw)) ? "iso8601" : "unknown";
}

function normalizeTimestamp(raw: string): number | null {
  const numeric = Number(raw);
  if (Number.isFinite(numeric)) {
    if (Math.abs(numeric) >= 1_000_000_000_000) return numeric;
    if (Math.abs(numeric) >= 1_000_000_000) return numeric * 1000;
    return null;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseNumber(raw: string | undefined): number | null {
  const value = Number(raw);
  return raw !== undefined && raw !== "" && Number.isFinite(value) ? value : null;
}

function normalizeRow(row: Record<string, string>, mapping: Record<string, string>): { bar: OHLCVBar | null; issue?: string } {
  const timestamp = normalizeTimestamp(row[mapping.timestamp ?? ""] ?? "");
  const open = parseNumber(row[mapping.open ?? ""]);
  const high = parseNumber(row[mapping.high ?? ""]);
  const low = parseNumber(row[mapping.low ?? ""]);
  const close = parseNumber(row[mapping.close ?? ""]);
  const volume = parseNumber(row[mapping.volume ?? ""]);
  if ([timestamp, open, high, low, close, volume].some((value) => value === null)) return { bar: null, issue: "invalid_required_value" };
  const numericOpen = Number(open);
  const numericHigh = Number(high);
  const numericLow = Number(low);
  const numericClose = Number(close);
  if (numericHigh < Math.max(numericOpen, numericClose, numericLow)) return { bar: null, issue: "invalid_ohlc_high" };
  if (numericLow > Math.min(numericOpen, numericClose, numericHigh)) return { bar: null, issue: "invalid_ohlc_low" };
  const bar: OHLCVBar = {
    timestamp: Number(timestamp),
    open: numericOpen,
    high: numericHigh,
    low: numericLow,
    close: numericClose,
    volume: Number(volume)
  };
  const quoteVolume = parseNumber(row[mapping.quoteVolume ?? ""]);
  const trades = parseNumber(row[mapping.trades ?? ""]);
  const takerBuyBaseVolume = parseNumber(row[mapping.takerBuyBaseVolume ?? ""]);
  const takerBuyQuoteVolume = parseNumber(row[mapping.takerBuyQuoteVolume ?? ""]);
  if (quoteVolume !== null) bar.quoteVolume = quoteVolume;
  if (trades !== null) bar.trades = trades;
  if (takerBuyBaseVolume !== null) bar.takerBuyVolume = takerBuyBaseVolume;
  if (takerBuyQuoteVolume !== null) bar.takerSellVolume = takerBuyQuoteVolume;
  return { bar };
}

function detectSchema(headers: string[], mapping: Record<string, string>): OfflineCsvNormalizationPreview["detectedSchema"] {
  if (REQUIRED_FIELDS.every((field) => mapping[field] === field) && OPTIONAL_FIELDS.some((field) => mapping[field] !== undefined)) return "extended_ohlcv";
  if (REQUIRED_FIELDS.every((field) => mapping[field] === field)) return "generic_ohlcv";
  if (REQUIRED_FIELDS.every((field) => mapping[field] !== undefined)) return "alias_ohlcv";
  return headers.length > 0 ? "unknown" : "unknown";
}

export function detectOfflineCsvSchema(csvText: string): OfflineCsvNormalizationPreview {
  return previewNormalizedOhlcvRows(csvText, 5);
}

export function previewNormalizedOhlcvRows(csvText: string, limit = 5): OfflineCsvNormalizationPreview {
  const { headers, rows, rowWidthWarnings } = parseCsvRows(csvText);
  const columnMapping = buildColumnMapping(headers);
  const missingRequiredFields = REQUIRED_FIELDS.filter((field) => columnMapping[field] === undefined);
  const optionalFieldsDetected = OPTIONAL_FIELDS.filter((field) => columnMapping[field] !== undefined);
  const sampleRows = rows.slice(0, limit);
  const warnings = [...rowWidthWarnings];
  const blockingReasons: string[] = [];
  if (headers.length === 0) blockingReasons.push("empty_csv");
  if (missingRequiredFields.length > 0) blockingReasons.push("missing_required_fields");
  const firstTimestamp = rows[0]?.[columnMapping.timestamp ?? ""] ?? "";
  const detectedTimestampFormat = timestampFormat(firstTimestamp);
  if (columnMapping.timestamp !== undefined && detectedTimestampFormat === "unknown") blockingReasons.push("timestamp_unparseable");

  const normalizedPreviewRows: OHLCVBar[] = [];
  if (missingRequiredFields.length === 0) {
    for (const row of sampleRows) {
      const normalized = normalizeRow(row, columnMapping);
      if (normalized.bar) normalizedPreviewRows.push(normalized.bar);
      if (normalized.issue) blockingReasons.push(normalized.issue);
    }
  }

  const uniqueBlockingReasons = [...new Set(blockingReasons)];
  const verdict: NormalizationVerdict =
    uniqueBlockingReasons.length > 0
      ? "blocked"
      : "ready_to_normalize";

  return {
    originalColumns: headers,
    detectedSchema: detectSchema(headers, columnMapping),
    columnMapping,
    missingRequiredFields,
    optionalFieldsDetected,
    timestampFormat: detectedTimestampFormat,
    sampleRows,
    normalizedPreviewRows,
    warnings: [...new Set(warnings)],
    blockingReasons: uniqueBlockingReasons,
    verdict
  };
}

function formatCsvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll("\"", "\"\"")}"` : text;
}

export function normalizeOfflineCsv(csvText: string, mapping: Record<string, string>): string {
  const { rows } = parseCsvRows(csvText);
  for (const required of REQUIRED_FIELDS) {
    if (!mapping[required]) throw new Error(`missing required mapping: ${required}`);
  }
  const optionalFields = OPTIONAL_FIELDS.filter((field) => mapping[field] !== undefined);
  const outputHeaders = [...REQUIRED_FIELDS, ...optionalFields];
  const outputRows = rows.map((row, index) => {
    const normalized = normalizeRow(row, mapping);
    if (!normalized.bar) throw new Error(`cannot normalize row ${index + 2}: ${normalized.issue ?? "invalid_row"}`);
    const values: Record<string, string | number> = {
      timestamp: normalized.bar.timestamp,
      open: normalized.bar.open,
      high: normalized.bar.high,
      low: normalized.bar.low,
      close: normalized.bar.close,
      volume: normalized.bar.volume
    };
    if (normalized.bar.quoteVolume !== undefined) values.quoteVolume = normalized.bar.quoteVolume;
    if (normalized.bar.trades !== undefined) values.trades = normalized.bar.trades;
    if (normalized.bar.takerBuyVolume !== undefined) values.takerBuyBaseVolume = normalized.bar.takerBuyVolume;
    if (normalized.bar.takerSellVolume !== undefined) values.takerBuyQuoteVolume = normalized.bar.takerSellVolume;
    return outputHeaders.map((header) => formatCsvCell(values[header] ?? "")).join(",");
  });
  return [outputHeaders.join(","), ...outputRows].join("\n");
}
