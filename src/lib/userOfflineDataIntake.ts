import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { importOfflineMarketData, type OfflineDataImportOptions } from "./offlineMarketData.ts";
import { validateRealOfflineDataContract, type RealOfflineContractVerdict, type RealOfflineSchema } from "./realOfflineDataContract.ts";
import type { DataQualityReport } from "./types.ts";

export interface UserOfflineMetadata {
  sourceLabel?: string;
  exchangeLabel?: string;
  symbol?: string;
  timeframe?: string;
  sourceType?: string;
  exportedAt?: string;
  timezone?: string;
  notes?: string;
  [key: string]: unknown;
}

export interface UserOfflineIntakeReport {
  csvExists: boolean;
  metaExists: boolean;
  csvPath: string;
  metaPath: string;
  filename: string;
  meta: UserOfflineMetadata | null;
  contractVerdict: RealOfflineContractVerdict | "not_checked" | "blocked";
  dataQualityVerdict: DataQualityReport["verdict"] | "not_checked";
  rowCount: number;
  warnings: string[];
  blockingReasons: string[];
  readyForTrial: boolean;
}

export interface RealOfflineCandidate {
  csvPath: string;
  metaPath: string;
  pairStatus: "ready" | "missing_csv" | "missing_meta" | "blocked" | "warning";
  symbol: string;
  timeframe: string;
  rowCount: number;
  sourceType: string;
  sourceLabel: string;
  exchangeLabel: string;
  hasSensitiveFields: boolean;
  dataQualityVerdict: UserOfflineIntakeReport["dataQualityVerdict"];
  contractVerdict: UserOfflineIntakeReport["contractVerdict"];
  readyForTrial: boolean;
  blockingReasons: string[];
  warnings: string[];
}

const FORBIDDEN_META_KEYS = ["apiKey", "secret", "secretKey", "privateKey", "credential", "accountId"] as const;

function csvHeaders(csvText: string): string[] {
  return (csvText.trim().split(/\r?\n/)[0] ?? "").split(",").map((item) => item.trim());
}

function schemaForHeaders(headers: string[]): RealOfflineSchema {
  const headerSet = new Set(headers);
  if (headerSet.has("bidPrice") || headerSet.has("askPrice")) return "ORDERBOOK_SNAPSHOT_PLACEHOLDER";
  if (headerSet.has("openTime") || headerSet.has("closeTime")) return "BINANCE_KLINE_EXPORT";
  if (["quoteVolume", "trades", "takerBuyBaseVolume", "takerBuyQuoteVolume"].some((field) => headerSet.has(field))) return "EXCHANGE_EXTENDED_OHLCV";
  return "GENERIC_OHLCV";
}

function parseMeta(path: string): { meta: UserOfflineMetadata | null; warnings: string[]; blockingReasons: string[] } {
  if (!existsSync(path)) return { meta: null, warnings: ["metadata_missing"], blockingReasons: ["meta_json_required"] };
  const meta = JSON.parse(readFileSync(path, "utf8")) as UserOfflineMetadata;
  const lowerKeys = Object.keys(meta).map((key) => key.toLowerCase());
  const blockingReasons: string[] = [];
  for (const key of FORBIDDEN_META_KEYS) {
    if (lowerKeys.includes(key.toLowerCase())) blockingReasons.push("metadata_contains_forbidden_sensitive_key");
  }
  return { meta, warnings: [], blockingReasons };
}

export function validateUserOfflineDataPair(csvPath: string, metaPath: string): UserOfflineIntakeReport {
  const csvExists = existsSync(csvPath);
  const metaExists = existsSync(metaPath);
  const warnings: string[] = [];
  const blockingReasons: string[] = [];
  const { meta, warnings: metaWarnings, blockingReasons: metaBlocks } = parseMeta(metaPath);
  warnings.push(...metaWarnings);
  blockingReasons.push(...metaBlocks);

  if (!csvExists) blockingReasons.push("csv_required");
  if (!metaExists) blockingReasons.push("meta_json_required");
  if (meta && meta.sourceType !== "user_offline") blockingReasons.push("source_type_must_be_user_offline");
  if (meta && (!meta.symbol || !meta.timeframe)) blockingReasons.push("symbol_timeframe_required");

  let contractVerdict: UserOfflineIntakeReport["contractVerdict"] = "not_checked";
  let dataQualityVerdict: UserOfflineIntakeReport["dataQualityVerdict"] = "not_checked";
  let rowCount = 0;
  if (csvExists) {
    const csvText = readFileSync(csvPath, "utf8");
    const headers = csvHeaders(csvText);
    const options: OfflineDataImportOptions = { filename: csvPath };
    if (meta?.symbol) options.symbol = meta.symbol;
    if (meta?.timeframe) options.timeframe = meta.timeframe;
    if (meta?.sourceLabel) options.sourceLabel = meta.sourceLabel;
    const imported = importOfflineMarketData(csvText, options);
    rowCount = imported.rowCount;
    dataQualityVerdict = imported.dataQualityReport.verdict;
    warnings.push(...imported.warnings);
    const contract = validateRealOfflineDataContract({
      headers,
      rowCount,
      timeframe: meta?.timeframe ?? imported.timeframe,
      sourceLabel: meta?.sourceLabel,
      schema: schemaForHeaders(headers),
      hasExchangeOrSourceInfo: Boolean(meta?.sourceLabel && meta?.exchangeLabel)
    });
    contractVerdict = contract.verdict;
    warnings.push(...contract.warnings);
    if (contract.verdict === "missing_required_fields" || contract.verdict === "unsupported_schema") blockingReasons.push(contract.verdict);
  }

  const readyForTrial = csvExists && metaExists && blockingReasons.length === 0 && contractVerdict !== "not_checked";
  return {
    csvExists,
    metaExists,
    csvPath,
    metaPath,
    filename: basename(csvPath),
    meta,
    contractVerdict,
    dataQualityVerdict,
    rowCount,
    warnings: [...new Set(warnings)],
    blockingReasons: [...new Set(blockingReasons)],
    readyForTrial
  };
}

export function listUserOfflineCandidates(directory = "data/user_offline"): Array<{ csvPath: string; metaPath: string }> {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((file) => file.endsWith(".csv"))
    .map((file) => {
      const csvPath = join(directory, file);
      return { csvPath, metaPath: join(dirname(csvPath), file.replace(/\.csv$/, ".meta.json")) };
    });
}

export function buildUserOfflineIntakeReport(directory = "data/user_offline"): UserOfflineIntakeReport[] {
  return listUserOfflineCandidates(directory).map((candidate) => validateUserOfflineDataPair(candidate.csvPath, candidate.metaPath));
}

export function detectRealOfflineCandidatePairs(directory = "data/user_offline"): RealOfflineCandidate[] {
  return buildUserOfflineIntakeReport(directory).map((report) => {
    const hasSensitiveFields = report.blockingReasons.includes("metadata_contains_forbidden_sensitive_key");
    const pairStatus =
      report.readyForTrial
        ? report.warnings.length > 0
          ? "warning"
          : "ready"
        : !report.csvExists
          ? "missing_csv"
          : !report.metaExists
            ? "missing_meta"
            : "blocked";
    return {
      csvPath: report.csvPath,
      metaPath: report.metaPath,
      pairStatus,
      symbol: report.meta?.symbol ?? "missing",
      timeframe: report.meta?.timeframe ?? "missing",
      rowCount: report.rowCount,
      sourceType: report.meta?.sourceType ?? "missing",
      sourceLabel: report.meta?.sourceLabel ?? "missing",
      exchangeLabel: report.meta?.exchangeLabel ?? "missing",
      hasSensitiveFields,
      dataQualityVerdict: report.dataQualityVerdict,
      contractVerdict: report.contractVerdict,
      readyForTrial: report.readyForTrial,
      blockingReasons: report.blockingReasons,
      warnings: report.warnings
    };
  });
}
