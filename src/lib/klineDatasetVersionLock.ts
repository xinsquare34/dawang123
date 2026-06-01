import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface KlineDatasetVersionLock {
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  months: string[];
  normalizedCsvPath: string;
  metaPath: string;
  sha256: string;
  rowCount: number;
  startTime: number | null;
  endTime: number | null;
  sourceManifests: string[];
  createdAt: string;
  locked: boolean;
  notes: string[];
}

export interface KlineDatasetVersionLockStore {
  generatedAt: string;
  locks: KlineDatasetVersionLock[];
  warnings: string[];
}

function lockPath(projectRoot = "."): string {
  return join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_dataset_version_locks.json");
}

function monthFromPath(path: string): string | null {
  return path.match(/20\d{2}-\d{2}/)?.[0] ?? null;
}

export function createKlineDatasetVersionLock(input: {
  normalizedCsvPath: string;
  metaPath: string;
  sourceManifests: string[];
  projectRoot?: string;
  notes?: string[];
}): KlineDatasetVersionLock {
  const meta = JSON.parse(readFileSync(input.metaPath, "utf8")) as { symbol: string; timeframe: string };
  const csvText = readFileSync(input.normalizedCsvPath, "utf8");
  const imported = importOfflineMarketData(csvText, { filename: input.normalizedCsvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: "public_binance_klines" });
  const sha256 = computeArtifactHash(csvText);
  const months = [...new Set(input.sourceManifests.map(monthFromPath).filter((month): month is string => Boolean(month)))].sort();
  return {
    datasetVersionId: `kline_${meta.symbol}_${meta.timeframe}_${months.join("_") || "unknown"}_${sha256.slice(0, 12)}`,
    symbol: meta.symbol,
    timeframe: meta.timeframe,
    months,
    normalizedCsvPath: input.normalizedCsvPath,
    metaPath: input.metaPath,
    sha256,
    rowCount: imported.rows.length,
    startTime: imported.startTime,
    endTime: imported.endTime,
    sourceManifests: input.sourceManifests,
    createdAt: new Date().toISOString(),
    locked: true,
    notes: input.notes ?? ["public kline dataset version locked for reproducible research"]
  };
}

export function verifyKlineDatasetVersionLock(lock: KlineDatasetVersionLock): { verdict: "pass" | "warning" | "blocked"; warnings: string[] } {
  const warnings: string[] = [];
  if (!existsSync(lock.normalizedCsvPath)) return { verdict: "blocked", warnings: ["normalized_csv_missing"] };
  if (!existsSync(lock.metaPath)) return { verdict: "blocked", warnings: ["meta_missing"] };
  const current = computeArtifactHash(readFileSync(lock.normalizedCsvPath, "utf8"));
  if (current !== lock.sha256) warnings.push("dataset_hash_changed_after_lock");
  return { verdict: warnings.length > 0 ? "warning" : "pass", warnings };
}

export function saveKlineDatasetVersionLock(lock: KlineDatasetVersionLock, projectRoot = "."): string {
  const path = lockPath(projectRoot);
  mkdirSync(dirname(path), { recursive: true });
  const existing = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as KlineDatasetVersionLockStore : { generatedAt: new Date().toISOString(), locks: [], warnings: [] };
  const locks = [...existing.locks.filter((item) => item.datasetVersionId !== lock.datasetVersionId), lock];
  writeFileSync(path, `${JSON.stringify({ generatedAt: new Date().toISOString(), locks, warnings: detectVersionHashChange(locks) }, null, 2)}\n`);
  return path;
}

export function listKlineDatasetVersionLocks(projectRoot = "."): KlineDatasetVersionLock[] {
  const path = lockPath(projectRoot);
  if (!existsSync(path)) return [];
  return (JSON.parse(readFileSync(path, "utf8")) as KlineDatasetVersionLockStore).locks ?? [];
}

export function detectVersionHashChange(locks: KlineDatasetVersionLock[]): string[] {
  return locks.flatMap((lock) => verifyKlineDatasetVersionLock(lock).warnings.map((warning) => `${warning}:${lock.datasetVersionId}`));
}
