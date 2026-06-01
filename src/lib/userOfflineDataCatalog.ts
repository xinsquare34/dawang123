import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { scoreRealDataReadiness } from "./realDataReadiness.ts";
import { auditTimeSeriesIntegrity } from "./timeSeriesIntegrity.ts";
import { buildUserOfflineIntakeReport } from "./userOfflineDataIntake.ts";

export interface CatalogDatasetEntry {
  datasetKey: string;
  csvPath: string;
  metaPath: string;
  symbol: string;
  timeframe: string;
  sourceType: string;
  sourceLabel: string;
  exchangeLabel: string;
  rowCount: number;
  readinessScore: number;
  readinessVerdict: "not_ready" | "limited_trial" | "ready_for_trial";
  timeIntegrityVerdict: "pass" | "warning" | "reject" | "not_checked";
  dataQualityVerdict: "pass" | "warning" | "reject" | "not_checked";
  readyForTrial: boolean;
  blockingReasons: string[];
  warnings: string[];
  hash: string;
  startTime: number | null;
  endTime: number | null;
}

export interface UserOfflineDatasetCatalog {
  generatedAt: string;
  candidateCount: number;
  readyCount: number;
  blockedCount: number;
  limitedTrialCount: number;
  bySymbol: Record<string, number>;
  byTimeframe: Record<string, number>;
  bySourceLabel: Record<string, number>;
  datasets: CatalogDatasetEntry[];
  warnings: string[];
}

function increment(target: Record<string, number>, key: string): void {
  target[key] = (target[key] ?? 0) + 1;
}

function overlaps(left: CatalogDatasetEntry, right: CatalogDatasetEntry): boolean {
  if (left.startTime === null || left.endTime === null || right.startTime === null || right.endTime === null) return false;
  return left.startTime <= right.endTime && right.startTime <= left.endTime;
}

export function buildUserOfflineDataCatalog(directory = "data/user_offline", outputPath?: string): UserOfflineDatasetCatalog {
  const reports = buildUserOfflineIntakeReport(directory);
  const datasets: CatalogDatasetEntry[] = reports.map((report) => {
    const csvText = report.csvExists ? readFileSync(report.csvPath, "utf8") : "";
    const hash = report.csvExists ? computeArtifactHash(csvText) : "missing";
    const imported = report.csvExists ? importOfflineMarketData(csvText, {
      filename: report.csvPath,
      symbol: report.meta?.symbol,
      timeframe: report.meta?.timeframe,
      sourceLabel: report.meta?.sourceLabel
    }) : null;
    const integrity = imported && report.meta?.timeframe ? auditTimeSeriesIntegrity(imported.rows, report.meta.timeframe) : undefined;
    const readiness = scoreRealDataReadiness({ intake: report, integrity });
    const sourceType = report.meta?.sourceType ?? "missing";
    const blockingReasons = [...report.blockingReasons];
    if (sourceType === "synthetic") blockingReasons.push("synthetic_not_allowed_in_user_offline_catalog");
    return {
      datasetKey: `${report.meta?.symbol ?? "missing"}:${report.meta?.timeframe ?? "missing"}:${hash.slice(0, 12)}`,
      csvPath: report.csvPath,
      metaPath: report.metaPath,
      symbol: report.meta?.symbol ?? "missing",
      timeframe: report.meta?.timeframe ?? "missing",
      sourceType,
      sourceLabel: report.meta?.sourceLabel ?? "missing",
      exchangeLabel: report.meta?.exchangeLabel ?? "missing",
      rowCount: report.rowCount,
      readinessScore: readiness.totalScore,
      readinessVerdict: readiness.verdict,
      timeIntegrityVerdict: integrity?.verdict ?? "not_checked",
      dataQualityVerdict: report.dataQualityVerdict,
      readyForTrial: report.readyForTrial && readiness.verdict !== "not_ready" && sourceType === "user_offline",
      blockingReasons: [...new Set(blockingReasons)],
      warnings: [...new Set([...report.warnings, ...readiness.warnings])],
      hash,
      startTime: imported?.startTime ?? null,
      endTime: imported?.endTime ?? null
    };
  });

  const bySymbol: Record<string, number> = {};
  const byTimeframe: Record<string, number> = {};
  const bySourceLabel: Record<string, number> = {};
  for (const dataset of datasets) {
    increment(bySymbol, dataset.symbol);
    increment(byTimeframe, dataset.timeframe);
    increment(bySourceLabel, dataset.sourceLabel);
  }
  const warnings = detectDuplicateDatasets({ generatedAt: "", candidateCount: 0, readyCount: 0, blockedCount: 0, limitedTrialCount: 0, bySymbol, byTimeframe, bySourceLabel, datasets, warnings: [] });
  const catalog: UserOfflineDatasetCatalog = {
    generatedAt: new Date().toISOString(),
    candidateCount: datasets.length,
    readyCount: datasets.filter((dataset) => dataset.readyForTrial).length,
    blockedCount: datasets.filter((dataset) => dataset.blockingReasons.length > 0).length,
    limitedTrialCount: datasets.filter((dataset) => dataset.readinessVerdict === "limited_trial").length,
    bySymbol,
    byTimeframe,
    bySourceLabel,
    datasets,
    warnings
  };
  if (outputPath) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`);
  }
  return catalog;
}

export function filterCatalogReadyForTrial(catalog: UserOfflineDatasetCatalog): CatalogDatasetEntry[] {
  return catalog.datasets.filter((dataset) => dataset.readyForTrial);
}

export function groupCatalogBySymbol(catalog: UserOfflineDatasetCatalog): Record<string, CatalogDatasetEntry[]> {
  return Object.fromEntries(Object.keys(catalog.bySymbol).map((symbol) => [symbol, catalog.datasets.filter((dataset) => dataset.symbol === symbol)]));
}

export function groupCatalogByTimeframe(catalog: UserOfflineDatasetCatalog): Record<string, CatalogDatasetEntry[]> {
  return Object.fromEntries(Object.keys(catalog.byTimeframe).map((timeframe) => [timeframe, catalog.datasets.filter((dataset) => dataset.timeframe === timeframe)]));
}

export function detectDuplicateDatasets(catalog: UserOfflineDatasetCatalog): string[] {
  const warnings: string[] = [];
  for (let index = 0; index < catalog.datasets.length; index += 1) {
    for (let otherIndex = index + 1; otherIndex < catalog.datasets.length; otherIndex += 1) {
      const left = catalog.datasets[index]!;
      const right = catalog.datasets[otherIndex]!;
      if (left.symbol === right.symbol && left.timeframe === right.timeframe && left.hash === right.hash) warnings.push(`duplicate_dataset:${left.datasetKey}`);
      if (left.symbol === right.symbol && left.timeframe === right.timeframe && left.hash !== right.hash && overlaps(left, right)) warnings.push(`overlapping_dataset_window:${left.datasetKey}:${right.datasetKey}`);
    }
  }
  return [...new Set(warnings)];
}

export function loadUserOfflineDataCatalog(path = "data/research/user_offline_catalog.json"): UserOfflineDatasetCatalog | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as UserOfflineDatasetCatalog;
}
