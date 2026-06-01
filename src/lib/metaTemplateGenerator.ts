export interface MetaTemplateInput {
  csvFilename: string;
  symbol?: string | undefined;
  timeframe?: string | undefined;
  exchangeLabel?: string | undefined;
  sourceLabel?: string | undefined;
  timezone?: string | undefined;
  notes?: string | undefined;
  exportedAt?: string | undefined;
}

export interface GeneratedMetaTemplate {
  filename: string;
  metadata: {
    sourceLabel: string;
    exchangeLabel: string;
    symbol: string;
    timeframe: string;
    sourceType: "user_offline";
    exportedAt: string;
    timezone: string;
    notes: string;
  };
  warnings: string[];
  missingFields: string[];
  readyToWrite: boolean;
}

const TIMEFRAME_PATTERN = /^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d)$/;
const FORBIDDEN_META_TEMPLATE_KEYS = ["apiKey", "secret", "secretKey", "privateKey"] as const;

export function inferSymbolTimeframeFromFilename(filename: string): { symbol?: string | undefined; timeframe?: string | undefined } {
  const base = filename.split("/").at(-1)?.replace(/\.csv$/i, "") ?? filename;
  const parts = base.split(/[_-]/).filter(Boolean);
  const timeframe = parts.find((part) => TIMEFRAME_PATTERN.test(part));
  const symbol = parts.find((part) => /^[A-Z0-9]{5,20}$/.test(part) && part !== timeframe);
  return { symbol, timeframe };
}

export function validateGeneratedMetaTemplate(meta: Record<string, unknown>): { valid: boolean; missingFields: string[]; warnings: string[] } {
  const warnings: string[] = [];
  const missingFields = ["sourceLabel", "exchangeLabel", "symbol", "timeframe", "sourceType", "exportedAt", "timezone"]
    .filter((field) => typeof meta[field] !== "string" || String(meta[field]).trim().length === 0);
  if (meta.sourceType !== "user_offline") missingFields.push("sourceType:user_offline");
  const keys = Object.keys(meta).map((key) => key.toLowerCase());
  if (FORBIDDEN_META_TEMPLATE_KEYS.some((key) => keys.includes(key.toLowerCase()))) warnings.push("metadata_contains_forbidden_sensitive_key");
  if (meta.exchangeLabel === "user_provided_exchange_name") warnings.push("exchange_label_placeholder_requires_user_review");
  return { valid: missingFields.length === 0 && warnings.length === 0, missingFields: [...new Set(missingFields)], warnings };
}

export function generateUserOfflineMetaTemplate(input: MetaTemplateInput): GeneratedMetaTemplate {
  const inferred = inferSymbolTimeframeFromFilename(input.csvFilename);
  const metadata = {
    sourceLabel: input.sourceLabel ?? "user_offline_export",
    exchangeLabel: input.exchangeLabel ?? "user_provided_exchange_name",
    symbol: input.symbol ?? inferred.symbol ?? "",
    timeframe: input.timeframe ?? inferred.timeframe ?? "",
    sourceType: "user_offline" as const,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    timezone: input.timezone ?? "UTC",
    notes: input.notes ?? "User-provided offline historical OHLCV. No credential material stored."
  };
  const validation = validateGeneratedMetaTemplate(metadata);
  const missingFields = validation.missingFields.filter((field) => field !== "exchangeLabel" || metadata.exchangeLabel.length === 0);
  const warnings = [
    ...validation.warnings,
    ...(metadata.symbol.length === 0 ? ["symbol_not_inferred"] : []),
    ...(metadata.timeframe.length === 0 ? ["timeframe_not_inferred"] : [])
  ];
  return {
    filename: input.csvFilename.replace(/\.csv$/i, ".meta.json"),
    metadata,
    warnings: [...new Set(warnings)],
    missingFields: [...new Set(missingFields)],
    readyToWrite: missingFields.length === 0 && !warnings.includes("metadata_contains_forbidden_sensitive_key")
  };
}
