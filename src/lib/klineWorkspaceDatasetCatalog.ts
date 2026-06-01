import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildUserOfflineDataCatalog } from "./userOfflineDataCatalog.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import { listKlineDatasetVersionLocks } from "./klineDatasetVersionLock.ts";

export interface KlineWorkspaceDatasetCatalogEntry {
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  csvPath: string;
  metaPath: string;
  rowCount: number;
  startTime: number | null;
  endTime: number | null;
  monthCoverage: string[];
  qualityScore: number;
  sha256: string;
  readyForStrategyLab: boolean;
  warnings: string[];
}

export interface KlineWorkspaceDatasetCatalog {
  generatedAt: string;
  datasetCount: number;
  bySymbol: Record<string, number>;
  byTimeframe: Record<string, number>;
  byMonthCoverage: Record<string, number>;
  readyForStrategyLabCount: number;
  limitedCount: number;
  blockedCount: number;
  datasets: KlineWorkspaceDatasetCatalogEntry[];
  warnings: string[];
}

function inc(target: Record<string, number>, key: string): void {
  target[key] = (target[key] ?? 0) + 1;
}

export function buildKlineWorkspaceDatasetCatalog(projectRoot = "."): KlineWorkspaceDatasetCatalog {
  const workspace = getKlineWorkspacePaths(projectRoot);
  const catalog = buildUserOfflineDataCatalog(workspace.normalizedDir);
  const locks = listKlineDatasetVersionLocks(projectRoot);
  const lockByPath = new Map(locks.map((lock) => [lock.normalizedCsvPath, lock]));
  const byMonthCoverage: Record<string, number> = {};
  const datasets = catalog.datasets.map((dataset) => {
    const lock = lockByPath.get(dataset.csvPath);
    const monthCoverage = lock?.months ?? [];
    for (const month of monthCoverage) inc(byMonthCoverage, month);
    return {
      datasetVersionId: lock?.datasetVersionId ?? `unlocked:${dataset.datasetKey}`,
      symbol: dataset.symbol,
      timeframe: dataset.timeframe,
      csvPath: dataset.csvPath,
      metaPath: dataset.metaPath,
      rowCount: dataset.rowCount,
      startTime: dataset.startTime,
      endTime: dataset.endTime,
      monthCoverage,
      qualityScore: dataset.readinessScore,
      sha256: dataset.hash,
      readyForStrategyLab: dataset.readyForTrial,
      warnings: [...dataset.warnings, ...(lock ? [] : ["dataset_version_lock_missing"])]
    };
  });
  return {
    generatedAt: new Date().toISOString(),
    datasetCount: datasets.length,
    bySymbol: catalog.bySymbol,
    byTimeframe: catalog.byTimeframe,
    byMonthCoverage,
    readyForStrategyLabCount: datasets.filter((dataset) => dataset.readyForStrategyLab).length,
    limitedCount: catalog.limitedTrialCount,
    blockedCount: catalog.blockedCount,
    datasets,
    warnings: [...catalog.warnings, ...datasets.flatMap((dataset) => dataset.warnings.filter((warning) => warning === "dataset_version_lock_missing"))]
  };
}

export function saveKlineWorkspaceDatasetCatalog(catalog: KlineWorkspaceDatasetCatalog, projectRoot = "."): string {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_workspace_dataset_catalog.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(catalog, null, 2)}\n`);
  return path;
}
