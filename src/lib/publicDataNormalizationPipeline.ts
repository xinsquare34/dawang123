import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import type { PublicKlineDownloadManifest } from "./publicBinanceKlineDownloader.ts";
import type { OHLCVBar } from "./types.ts";

export interface PublicNormalizationResult {
  normalizedCsvPath: string;
  metaPath: string;
  rowCount: number;
  sha256Normalized: string;
  qualityReportPath: string;
  warnings: string[];
  verdict: "pass" | "warning" | "blocked";
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "\"") {
      quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function isHeader(line: string): boolean {
  return /open|timestamp|time/i.test(line) && Number.isNaN(Number(splitCsvLine(line)[0]));
}

export function parsePublicKlineCsv(csvText: string): OHLCVBar[] {
  const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
  const dataLines = lines.length > 0 && isHeader(lines[0]!) ? lines.slice(1) : lines;
  return dataLines.map((line) => {
    const cells = splitCsvLine(line);
    const timestamp = Number(cells[0]);
    const open = Number(cells[1]);
    const high = Number(cells[2]);
    const low = Number(cells[3]);
    const close = Number(cells[4]);
    const volume = Number(cells[5]);
    if (![timestamp, open, high, low, close, volume].every(Number.isFinite)) throw new Error(`invalid_public_kline_row:${line.slice(0, 80)}`);
    return { timestamp, open, high, low, close, volume };
  });
}

export function sortAndDedupeKlines(rows: OHLCVBar[]): OHLCVBar[] {
  const byTimestamp = new Map<number, OHLCVBar>();
  for (const row of rows) byTimestamp.set(row.timestamp, row);
  return [...byTimestamp.values()].sort((left, right) => left.timestamp - right.timestamp);
}

export function mergeMonthlyKlines(csvTexts: string[]): OHLCVBar[] {
  return sortAndDedupeKlines(csvTexts.flatMap((text) => parsePublicKlineCsv(text)));
}

export function normalizePublicKlineToHermesOhlcv(rows: OHLCVBar[]): string {
  const header = "timestamp,open,high,low,close,volume";
  const body = rows.map((row) => [row.timestamp, row.open, row.high, row.low, row.close, row.volume].join(","));
  return [header, ...body].join("\n");
}

export function validateNormalizedPublicDataset(rows: OHLCVBar[]): { verdict: "pass" | "warning" | "blocked"; warnings: string[] } {
  const report = validateOHLCVData(rows);
  return {
    verdict: report.verdict === "reject" ? "blocked" : report.verdict,
    warnings: report.verdict === "pass" ? [] : [report.verdict]
  };
}

export function writeKlineWorkspaceCsvAndMeta(input: {
  rows: OHLCVBar[];
  symbol: string;
  interval: string;
  sourceLabel?: string;
  exchangeLabel?: string;
  projectRoot?: string;
}): PublicNormalizationResult {
  const workspace = getKlineWorkspacePaths(input.projectRoot ?? ".");
  mkdirSync(workspace.normalizedDir, { recursive: true });
  mkdirSync(workspace.qualityReportsDir, { recursive: true });
  const outputBase = `${input.symbol}_${input.interval}_public_binance_user_offline`;
  const normalizedCsvPath = join(workspace.normalizedDir, `${outputBase}.csv`);
  const metaPath = join(workspace.normalizedDir, `${outputBase}.meta.json`);
  const sorted = sortAndDedupeKlines(input.rows);
  const csv = `${normalizePublicKlineToHermesOhlcv(sorted)}\n`;
  writeFileSync(normalizedCsvPath, csv);
  const meta = {
    sourceLabel: input.sourceLabel ?? "public_binance_klines",
    exchangeLabel: input.exchangeLabel ?? "binance_public_data",
    symbol: input.symbol,
    timeframe: input.interval,
    sourceType: "user_offline",
    exportedAt: new Date().toISOString(),
    timezone: "UTC",
    notes: "Public historical OHLCV/Kline data downloaded without credential material. No account data. No order data."
  };
  writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
  const quality = validateOHLCVData(sorted);
  const qualityReportPath = join(workspace.qualityReportsDir, `${outputBase}_quality.json`);
  writeFileSync(qualityReportPath, `${JSON.stringify(quality, null, 2)}\n`);
  return {
    normalizedCsvPath,
    metaPath,
    rowCount: sorted.length,
    sha256Normalized: computeArtifactHash(csv),
    qualityReportPath,
    warnings: quality.verdict === "pass" ? [] : [quality.verdict],
    verdict: quality.verdict === "reject" ? "blocked" : quality.verdict
  };
}

export function normalizeFromDownloadManifest(manifest: PublicKlineDownloadManifest, projectRoot = "."): PublicNormalizationResult {
  const paths = manifest.extractedFiles.filter((path) => path.endsWith(".csv") && existsSync(path));
  if (paths.length === 0) throw new Error("no_extracted_public_kline_csv");
  const rows = mergeMonthlyKlines(paths.map((path) => readFileSync(path, "utf8")));
  return writeKlineWorkspaceCsvAndMeta({ rows, symbol: manifest.symbol, interval: manifest.interval, projectRoot });
}

export function pointerManifestForDataUserOffline(result: PublicNormalizationResult): { filename: string; targetCsv: string; targetMeta: string } {
  return {
    filename: `${basename(result.normalizedCsvPath)}.pointer.json`,
    targetCsv: result.normalizedCsvPath,
    targetMeta: result.metaPath
  };
}
