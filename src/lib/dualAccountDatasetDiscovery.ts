import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, dirname, join } from "node:path";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface DualAccountReplayDataset {
  datasetId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  csvPath: string;
  metaPath: string;
  rowCount: number;
  startTime: number | null;
  endTime: number | null;
  qualityScore: number;
  sha256: string;
  readyForDualAccountReplay: boolean;
  warnings: string[];
  blockingReasons: string[];
}

export interface DualAccountDatasetDiscoveryReport {
  generatedAt: string;
  datasetCount: number;
  readyCount: number;
  missingRequiredDatasets: string[];
  readyDatasets: DualAccountReplayDataset[];
  blockedDatasets: DualAccountReplayDataset[];
  warnings: string[];
}

const REQUIRED = ["BTCUSDT:5m", "BTCUSDT:15m", "ETHUSDT:5m", "ETHUSDT:15m"] as const;

function hashFile(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function loadVersionLocks(root = "."): Map<string, string> {
  const path = join(getKlineWorkspacePaths(root).indexesDir, "kline_dataset_version_locks.json");
  if (!existsSync(path)) return new Map();
  const parsed = JSON.parse(readFileSync(path, "utf8")) as { locks?: Array<{ symbol?: string; timeframe?: string; datasetVersionId?: string }> };
  return new Map((parsed.locks ?? []).map((lock) => [`${lock.symbol}:${lock.timeframe}`, lock.datasetVersionId ?? ""]));
}

export function discoverDualAccountReplayDatasets(inputDir = getKlineWorkspacePaths().normalizedDir, root = "."): DualAccountDatasetDiscoveryReport {
  const versionLocks = loadVersionLocks(root);
  const datasets: DualAccountReplayDataset[] = [];
  if (!existsSync(inputDir)) {
    return { generatedAt: new Date().toISOString(), datasetCount: 0, readyCount: 0, missingRequiredDatasets: [...REQUIRED], readyDatasets: [], blockedDatasets: [], warnings: ["normalized_input_dir_missing"] };
  }
  for (const file of readdirSync(inputDir).filter((entry) => entry.endsWith(".csv"))) {
    const csvPath = join(inputDir, file);
    const metaPath = csvPath.replace(/\.csv$/, ".meta.json");
    const warnings: string[] = [];
    const blockingReasons: string[] = [];
    if (!existsSync(metaPath)) blockingReasons.push("meta_missing");
    const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceType?: string; sourceLabel?: string } : {};
    if (meta.sourceType !== "user_offline") blockingReasons.push("source_type_not_user_offline");
    const imported = importOfflineMarketData(readFileSync(csvPath, "utf8"), { filename: file, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel });
    if (imported.dataQualityReport.verdict !== "pass") blockingReasons.push("data_quality_not_pass");
    if (imported.rowCount < 5000) warnings.push("row_count_limited_for_dual_replay");
    const key = `${imported.symbol}:${imported.timeframe}`;
    const datasetVersionId = versionLocks.get(key) || `unlocked_${createHash("sha256").update(`${key}:${basename(csvPath)}`).digest("hex").slice(0, 12)}`;
    if (!versionLocks.has(key)) warnings.push("dataset_version_lock_missing");
    datasets.push({
      datasetId: imported.datasetId,
      datasetVersionId,
      symbol: imported.symbol,
      timeframe: imported.timeframe,
      csvPath,
      metaPath,
      rowCount: imported.rowCount,
      startTime: imported.startTime,
      endTime: imported.endTime,
      qualityScore: imported.dataQualityReport.dataCompletenessScore,
      sha256: hashFile(csvPath),
      readyForDualAccountReplay: blockingReasons.length === 0,
      warnings,
      blockingReasons
    });
  }
  const readyDatasets = datasets.filter((dataset) => dataset.readyForDualAccountReplay);
  const present = new Set(datasets.map((dataset) => `${dataset.symbol}:${dataset.timeframe}`));
  const missingRequiredDatasets = REQUIRED.filter((key) => !present.has(key));
  return {
    generatedAt: new Date().toISOString(),
    datasetCount: datasets.length,
    readyCount: readyDatasets.length,
    missingRequiredDatasets,
    readyDatasets,
    blockedDatasets: datasets.filter((dataset) => !dataset.readyForDualAccountReplay),
    warnings: [
      ...(missingRequiredDatasets.length > 0 ? [`missing_required_datasets:${missingRequiredDatasets.join(",")}`] : []),
      ...datasets.flatMap((dataset) => dataset.warnings.map((warning) => `${dataset.symbol}:${dataset.timeframe}:${warning}`))
    ]
  };
}

export function writeDualAccountDatasetDiscovery(report = discoverDualAccountReplayDatasets(), outputPath = join(getKlineWorkspacePaths().indexesDir, "dual_account_dataset_discovery.json")): DualAccountDatasetDiscoveryReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
