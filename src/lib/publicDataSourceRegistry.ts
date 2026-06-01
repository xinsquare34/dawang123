export type PublicDataSourceType = "official_public_data" | "public_csv" | "public_zip" | "third_party_public_data";
export type PublicDataType = "ohlcv" | "klines" | "trades" | "aggTrades";
export type PublicDataSourceStatus = "active" | "watch" | "rejected";

export interface PublicDataSource {
  sourceId: string;
  name: string;
  baseUrl: string;
  sourceType: PublicDataSourceType;
  requiresLogin: boolean;
  requiresApiKey: boolean;
  allowsDirectDownload: boolean;
  dataTypes: PublicDataType[];
  allowedForHermes: boolean;
  riskNotes: string[];
  citationOrDocsUrl: string;
  status: PublicDataSourceStatus;
}

export interface DataSourceValidationResult {
  sourceId: string;
  verdict: "pass" | "watch" | "rejected";
  reasons: string[];
}

export const DEFAULT_PUBLIC_DATA_SOURCES: PublicDataSource[] = [
  {
    sourceId: "binance_public_data",
    name: "Binance Public Data",
    baseUrl: "https://data.binance.vision",
    sourceType: "official_public_data",
    requiresLogin: false,
    requiresApiKey: false,
    allowsDirectDownload: true,
    dataTypes: ["ohlcv", "klines", "trades", "aggTrades"],
    allowedForHermes: true,
    riskNotes: ["public static files only", "no account context", "offline research input"],
    citationOrDocsUrl: "https://github.com/binance/binance-public-data",
    status: "active"
  }
];

export function registerPublicDataSource(sources: PublicDataSource[], source: PublicDataSource): PublicDataSource[] {
  const existing = sources.filter((item) => item.sourceId !== source.sourceId);
  return [...existing, source];
}

export function listAllowedPublicDataSources(sources = DEFAULT_PUBLIC_DATA_SOURCES): PublicDataSource[] {
  return sources.filter((source) => source.allowedForHermes && source.status === "active");
}

export function rejectDataSource(sources: PublicDataSource[], sourceId: string, reason: string): PublicDataSource[] {
  return sources.map((source) => source.sourceId === sourceId
    ? { ...source, status: "rejected", allowedForHermes: false, riskNotes: [...source.riskNotes, reason] }
    : source);
}

export function validateDataSourceForHermes(source: PublicDataSource): DataSourceValidationResult {
  const reasons: string[] = [];
  if (source.requiresLogin) reasons.push("requires_login");
  if (source.requiresApiKey) reasons.push("requires_api_key");
  if (!source.allowsDirectDownload) reasons.push("direct_download_not_available");
  if (!source.citationOrDocsUrl) reasons.push("provenance_unclear");
  if (source.status === "rejected") reasons.push("source_rejected");
  const verdict = reasons.some((reason) => ["requires_login", "requires_api_key", "source_rejected"].includes(reason))
    ? "rejected"
    : reasons.length > 0 || source.sourceType === "third_party_public_data"
      ? "watch"
      : "pass";
  return { sourceId: source.sourceId, verdict, reasons };
}
