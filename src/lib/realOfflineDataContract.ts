export type RealOfflineSchema = "GENERIC_OHLCV" | "BINANCE_KLINE_EXPORT" | "EXCHANGE_EXTENDED_OHLCV" | "ORDERBOOK_SNAPSHOT_PLACEHOLDER";
export type RealOfflineContractVerdict = "pass" | "needs_provenance" | "insufficient_history" | "missing_required_fields" | "unsupported_schema";

export interface RealOfflineDataContract {
  requiredFields: string[];
  optionalFields: string[];
  supportedSchemas: RealOfflineSchema[];
  minRowsByTimeframe: Record<string, number>;
  requiredSourceLabel: true;
  requiresUserProvidedProvenance: true;
  allowedFileExtensions: string[];
  forbiddenFields: string[];
}

export interface RealOfflineContractCheck {
  verdict: RealOfflineContractVerdict;
  warnings: string[];
  requiredRows: number;
  missingFields: string[];
  canPromoteToPaperCandidate: boolean;
}

export const REAL_OFFLINE_DATA_CONTRACT: RealOfflineDataContract = {
  requiredFields: ["timestamp", "open", "high", "low", "close", "volume"],
  optionalFields: ["symbol", "timeframe", "quoteVolume", "trades", "takerBuyBaseVolume", "takerBuyQuoteVolume", "exchange", "source", "timezone"],
  supportedSchemas: ["GENERIC_OHLCV", "BINANCE_KLINE_EXPORT", "EXCHANGE_EXTENDED_OHLCV", "ORDERBOOK_SNAPSHOT_PLACEHOLDER"],
  minRowsByTimeframe: {
    "1m": 10000,
    "5m": 5000,
    "15m": 3000,
    default: 2000
  },
  requiredSourceLabel: true,
  requiresUserProvidedProvenance: true,
  allowedFileExtensions: [".csv"],
  forbiddenFields: ["credentialMaterial", "networkExecutionEndpoint", "privateAuthMaterial"]
};

export function requiredRowsForTimeframe(timeframe: string, contract = REAL_OFFLINE_DATA_CONTRACT): number {
  return contract.minRowsByTimeframe[timeframe] ?? contract.minRowsByTimeframe.default ?? 2000;
}

export function validateRealOfflineDataContract(input: {
  headers: string[];
  rowCount: number;
  timeframe: string;
  sourceLabel?: string | undefined;
  schema: RealOfflineSchema;
  hasExchangeOrSourceInfo?: boolean | undefined;
  contract?: RealOfflineDataContract | undefined;
}): RealOfflineContractCheck {
  const contract = input.contract ?? REAL_OFFLINE_DATA_CONTRACT;
  const headerSet = new Set(input.headers);
  const missingFields = contract.requiredFields.filter((field) => !headerSet.has(field));
  const warnings: string[] = [];
  if (!contract.supportedSchemas.includes(input.schema)) warnings.push("unsupported_schema");
  if (input.schema === "ORDERBOOK_SNAPSHOT_PLACEHOLDER") warnings.push("orderbook_placeholder_not_valid_for_ohlcv_backtest");
  if (!input.sourceLabel || input.sourceLabel === "unknown") warnings.push("source_label_required");
  if (!input.hasExchangeOrSourceInfo) warnings.push("exchange_or_source_info_missing");
  const requiredRows = requiredRowsForTimeframe(input.timeframe, contract);
  if (input.rowCount < requiredRows) warnings.push("insufficient_history");

  const verdict: RealOfflineContractVerdict =
    missingFields.length > 0
      ? "missing_required_fields"
      : !contract.supportedSchemas.includes(input.schema) || input.schema === "ORDERBOOK_SNAPSHOT_PLACEHOLDER"
        ? "unsupported_schema"
        : !input.sourceLabel || input.sourceLabel === "unknown"
          ? "needs_provenance"
          : input.rowCount < requiredRows
            ? "insufficient_history"
            : "pass";

  return {
    verdict,
    warnings,
    requiredRows,
    missingFields,
    canPromoteToPaperCandidate: verdict === "pass" && Boolean(input.hasExchangeOrSourceInfo)
  };
}
