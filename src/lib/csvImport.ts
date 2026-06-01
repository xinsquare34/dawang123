import { readFileSync } from "node:fs";
import type { OHLCVBar } from "./types.ts";

export type CsvImportIssueCode =
  | "empty_csv"
  | "missing_required_field"
  | "invalid_numeric_value"
  | "invalid_timestamp"
  | "invalid_row_width";

export interface CsvImportIssue {
  code: CsvImportIssueCode;
  row: number;
  field?: string;
  message: string;
}

export interface CsvImportResult {
  bars: OHLCVBar[];
  issues: CsvImportIssue[];
  source: "synthetic_sample_csv" | "local_csv";
}

const REQUIRED_FIELDS = ["timestamp", "open", "high", "low", "close", "volume"] as const;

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

function parseTimestamp(raw: string, row: number, issues: CsvImportIssue[]): number | null {
  const numeric = Number(raw);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = Date.parse(raw);
  if (Number.isFinite(parsed)) return parsed;
  issues.push({ code: "invalid_timestamp", row, field: "timestamp", message: `Invalid timestamp at row ${row}` });
  return null;
}

function parseNumber(raw: string | undefined, field: string, row: number, issues: CsvImportIssue[]): number | null {
  const value = Number(raw);
  if (raw !== undefined && raw !== "" && Number.isFinite(value)) return value;
  issues.push({ code: "invalid_numeric_value", row, field, message: `Invalid numeric value for ${field} at row ${row}` });
  return null;
}

export function parseOhlcvCsv(csvText: string, source: CsvImportResult["source"] = "local_csv"): CsvImportResult {
  const normalized = csvText.trim();
  if (normalized.length === 0) {
    return { bars: [], issues: [{ code: "empty_csv", row: 0, message: "CSV is empty" }], source };
  }

  const lines = normalized.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const headers = parseCsvLine(lines[0] ?? "").map((header) => header.trim());
  const issues: CsvImportIssue[] = [];
  for (const required of REQUIRED_FIELDS) {
    if (!headers.includes(required)) {
      issues.push({ code: "missing_required_field", row: 1, field: required, message: `Missing required field: ${required}` });
    }
  }
  if (issues.some((issue) => issue.code === "missing_required_field")) {
    return { bars: [], issues, source };
  }

  const bars: OHLCVBar[] = [];
  for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
    const rowNumber = lineIndex + 1;
    const cells = parseCsvLine(lines[lineIndex] ?? "");
    if (cells.length !== headers.length) {
      issues.push({ code: "invalid_row_width", row: rowNumber, message: `Row ${rowNumber} has ${cells.length} cells, expected ${headers.length}` });
      continue;
    }
    const row = new Map<string, string>();
    headers.forEach((header, index) => row.set(header, cells[index] ?? ""));
    const timestamp = parseTimestamp(row.get("timestamp") ?? "", rowNumber, issues);
    const open = parseNumber(row.get("open"), "open", rowNumber, issues);
    const high = parseNumber(row.get("high"), "high", rowNumber, issues);
    const low = parseNumber(row.get("low"), "low", rowNumber, issues);
    const close = parseNumber(row.get("close"), "close", rowNumber, issues);
    const volume = parseNumber(row.get("volume"), "volume", rowNumber, issues);
    if ([timestamp, open, high, low, close, volume].some((value) => value === null)) continue;

    const bar: OHLCVBar = {
      timestamp: Number(timestamp),
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: Number(close),
      volume: Number(volume)
    };
    const optionalNumberFields = [
      "quoteVolume",
      "trades",
      "takerBuyVolume",
      "takerSellVolume",
      "spread",
      "spreadPct",
      "orderBookImbalance",
      "depthChange",
      "cancellationRate"
    ] as const;
    for (const field of optionalNumberFields) {
      const raw = row.get(field);
      if (raw !== undefined && raw !== "") {
        const parsed = parseNumber(raw, field, rowNumber, issues);
        if (parsed !== null) bar[field] = parsed;
      }
    }
    const symbol = row.get("symbol");
    const timeframe = row.get("timeframe");
    if (symbol) bar.symbol = symbol;
    if (timeframe) bar.timeframe = timeframe;
    bars.push(bar);
  }

  return {
    bars: bars.sort((a, b) => a.timestamp - b.timestamp),
    issues,
    source
  };
}

export function importOhlcvCsvFromFile(filePath: string, source: CsvImportResult["source"] = "local_csv"): CsvImportResult {
  return parseOhlcvCsv(readFileSync(filePath, "utf8"), source);
}
