import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { createDatasetManifest, type DatasetManifest } from "./datasetManifest.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface DownloadedDatasetManifest {
  datasetId: string;
  sourceId: string;
  sourceUrl: string;
  downloadManifestPath: string;
  normalizedCsvPath: string;
  metaPath: string;
  symbol: string;
  interval: string;
  start: string;
  end: string;
  rowCount: number;
  sha256Raw: string;
  sha256Normalized: string;
  provenanceStatus: "valid" | "weak" | "missing";
  workspaceRoot: "k线数据分析";
  noApiKeyUsed: true;
  noAccountData: true;
  noOrderData: true;
  warnings: string[];
  verdict: "pass" | "warning" | "blocked";
}

function storePath(projectRoot = "."): string {
  return join(getKlineWorkspacePaths(projectRoot).manifestsDir, "dataset_manifests", "downloaded_datasets.json");
}

export function createDownloadedDatasetManifest(input: Omit<DownloadedDatasetManifest, "datasetId" | "workspaceRoot" | "noApiKeyUsed" | "noAccountData" | "noOrderData" | "verdict" | "warnings"> & {
  projectRoot?: string;
  warnings?: string[];
}): DownloadedDatasetManifest {
  const warnings = input.warnings ?? [];
  const datasetId = `downloaded_${input.symbol}_${input.interval}_${input.sha256Normalized.slice(0, 12)}`;
  return {
    ...input,
    datasetId,
    workspaceRoot: "k线数据分析",
    noApiKeyUsed: true,
    noAccountData: true,
    noOrderData: true,
    warnings,
    verdict: !existsSync(input.normalizedCsvPath) || !existsSync(input.metaPath) ? "blocked" : warnings.length > 0 ? "warning" : "pass"
  };
}

export function verifyDownloadedDatasetManifest(manifest: DownloadedDatasetManifest): { verdict: "pass" | "blocked"; reasons: string[] } {
  const reasons: string[] = [];
  if (!manifest.noApiKeyUsed) reasons.push("credential_material_flag_not_true");
  if (!manifest.noAccountData) reasons.push("account_data_flag_not_true");
  if (!manifest.noOrderData) reasons.push("order_data_flag_not_true");
  if (!existsSync(manifest.normalizedCsvPath)) reasons.push("normalized_csv_missing");
  else if (computeArtifactHash(readFileSync(manifest.normalizedCsvPath)) !== manifest.sha256Normalized) reasons.push("normalized_hash_mismatch");
  return { verdict: reasons.length > 0 ? "blocked" : "pass", reasons };
}

export function saveDownloadedDatasetManifest(manifest: DownloadedDatasetManifest, projectRoot = "."): string {
  const path = storePath(projectRoot);
  mkdirSync(join(getKlineWorkspacePaths(projectRoot).manifestsDir, "dataset_manifests"), { recursive: true });
  const existing = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as { manifests?: DownloadedDatasetManifest[] } : { manifests: [] };
  const manifests = [
    ...(existing.manifests ?? []).filter((item) => item.datasetId !== manifest.datasetId && item.normalizedCsvPath !== manifest.normalizedCsvPath),
    manifest
  ];
  writeFileSync(path, `${JSON.stringify({ manifests }, null, 2)}\n`);
  return path;
}

export function linkToDatasetManifest(manifest: DownloadedDatasetManifest): DatasetManifest {
  const imported = importOfflineMarketData(readFileSync(manifest.normalizedCsvPath, "utf8"), {
    filename: manifest.normalizedCsvPath,
    symbol: manifest.symbol,
    timeframe: manifest.interval,
    sourceLabel: manifest.sourceId
  });
  return createDatasetManifest({
    datasetId: manifest.datasetId,
    filename: manifest.normalizedCsvPath,
    rows: imported.rows,
    symbol: manifest.symbol,
    timeframe: manifest.interval,
    sourceLabel: manifest.sourceId,
    sourceType: "user_offline",
    exchangeLabel: "binance_public_data",
    schemaType: imported.schemaType,
    dataQualityReport: imported.dataQualityReport,
    regimeCoverageSummary: "not_labeled",
    hasOutOfSample: false,
    costStressPassed: false,
    insufficientHistory: manifest.rowCount < 300,
    warnings: manifest.warnings
  });
}
