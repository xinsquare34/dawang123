import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { createDownloadedDatasetManifest, saveDownloadedDatasetManifest } from "./downloadedDatasetManifest.ts";
import { createKlineDatasetVersionLock, saveKlineDatasetVersionLock, type KlineDatasetVersionLock } from "./klineDatasetVersionLock.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import { mergeMonthlyKlines, writeKlineWorkspaceCsvAndMeta, type PublicNormalizationResult } from "./publicDataNormalizationPipeline.ts";
import type { PublicKlineDownloadManifest } from "./publicBinanceKlineDownloader.ts";

export interface PublicKlineBatchNormalizationConfig {
  manifestRoot?: string;
  projectRoot?: string;
  symbols?: string[];
  intervals?: string[];
}

export interface PublicKlineBatchNormalizationItem {
  symbol: string;
  interval: string;
  months: string[];
  result: PublicNormalizationResult;
  sourceManifests: string[];
  datasetVersionLock: KlineDatasetVersionLock;
}

export interface PublicKlineBatchNormalizationReport {
  generatedAt: string;
  normalizedCount: number;
  items: PublicKlineBatchNormalizationItem[];
  reportPath: string;
  warnings: string[];
}

function walkJson(root: string): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true })
    .map((entry) => join(root, String(entry)))
    .filter((path) => path.endsWith(".json") && existsSync(path));
}

function manifestMonth(manifest: PublicKlineDownloadManifest): string {
  return manifest.start === manifest.end ? manifest.start : `${manifest.start}_${manifest.end}`;
}

export function loadDownloadManifests(root: string): Array<{ path: string; manifest: PublicKlineDownloadManifest }> {
  return walkJson(root).map((path) => ({ path, manifest: JSON.parse(readFileSync(path, "utf8")) as PublicKlineDownloadManifest }))
    .filter((item) => item.manifest.sourceId === "binance_public_data");
}

export function normalizePublicKlineBatch(config: PublicKlineBatchNormalizationConfig = {}): PublicKlineBatchNormalizationReport {
  const projectRoot = config.projectRoot ?? ".";
  const workspace = getKlineWorkspacePaths(projectRoot);
  const manifestRoot = config.manifestRoot ?? join(workspace.manifestsDir, "download_manifests");
  const manifests = loadDownloadManifests(manifestRoot)
    .filter(({ manifest }) => manifest.status === "downloaded" || manifest.status === "skipped_existing")
    .filter(({ manifest }) => !config.symbols || config.symbols.includes(manifest.symbol))
    .filter(({ manifest }) => !config.intervals || config.intervals.includes(manifest.interval));
  const byKey = new Map<string, Array<{ path: string; manifest: PublicKlineDownloadManifest }>>();
  for (const item of manifests) {
    const key = `${item.manifest.symbol}:${item.manifest.interval}`;
    byKey.set(key, [...(byKey.get(key) ?? []), item]);
  }
  const items: PublicKlineBatchNormalizationItem[] = [];
  for (const [key, group] of byKey.entries()) {
    const [symbol, interval] = key.split(":") as [string, string];
    const csvTexts = group.flatMap((item) => item.manifest.extractedFiles.filter((path) => path.endsWith(".csv") && existsSync(path)).map((path) => readFileSync(path, "utf8")));
    if (csvTexts.length === 0) continue;
    const rows = mergeMonthlyKlines(csvTexts);
    const result = writeKlineWorkspaceCsvAndMeta({ rows, symbol, interval, projectRoot });
    const sourceManifests = group.map((item) => item.path);
    const rawHashes = group.flatMap((item) => Object.entries(item.manifest.sha256)).map(([path, hash]) => `${path}:${hash}`).join("|");
    const downloaded = createDownloadedDatasetManifest({
      sourceId: "binance_public_data",
      sourceUrl: group.map((item) => item.manifest.sourceUrl).join(","),
      downloadManifestPath: sourceManifests.join(","),
      normalizedCsvPath: result.normalizedCsvPath,
      metaPath: result.metaPath,
      symbol,
      interval,
      start: group.map((item) => item.manifest.start).sort()[0] ?? "unknown",
      end: group.map((item) => item.manifest.end).sort().at(-1) ?? "unknown",
      rowCount: result.rowCount,
      sha256Raw: computeArtifactHash(rawHashes),
      sha256Normalized: result.sha256Normalized,
      provenanceStatus: "valid",
      warnings: result.warnings
    });
    saveDownloadedDatasetManifest(downloaded, projectRoot);
    const lock = createKlineDatasetVersionLock({ normalizedCsvPath: result.normalizedCsvPath, metaPath: result.metaPath, sourceManifests, projectRoot });
    saveKlineDatasetVersionLock(lock, projectRoot);
    items.push({ symbol, interval, months: group.map((item) => manifestMonth(item.manifest)).sort(), result, sourceManifests, datasetVersionLock: lock });
  }
  const reportPath = join(workspace.indexesDir, "public_kline_batch_normalization_report.json");
  mkdirSync(dirname(reportPath), { recursive: true });
  const report = { generatedAt: new Date().toISOString(), normalizedCount: items.length, items, reportPath, warnings: items.length === 0 ? ["no_downloaded_manifests_to_normalize"] : [] };
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
