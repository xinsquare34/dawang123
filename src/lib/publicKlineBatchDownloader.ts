import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { buildPublicBinanceKlineUrl, downloadPublicBinanceKlines, type PublicBinanceMarket, type PublicKlineDownloadManifest, type PublicKlineInterval } from "./publicBinanceKlineDownloader.ts";
import { createKlineDownloadFailure, buildKlineDownloadFailureRegistry, saveKlineDownloadFailureRegistry, type KlineDownloadFailure } from "./klineDownloadFailureRegistry.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface PublicKlineBatchDownloadConfig {
  market: PublicBinanceMarket;
  symbols: string[];
  intervals: PublicKlineInterval[];
  months: string[];
  outRoot?: string;
  projectRoot?: string;
  maxFiles?: number;
  overwrite?: boolean;
  dryRun?: boolean;
  failFast?: boolean;
  retryCount?: number;
  retryDelayMs?: number;
  skipExisting?: boolean;
}

export interface PublicKlineBatchTask {
  market: PublicBinanceMarket;
  symbol: string;
  interval: PublicKlineInterval;
  month: string;
  url: string;
  rawPath: string;
  existing: boolean;
}

export interface PublicKlineBatchDownloadReport {
  batchId: string;
  generatedAt: string;
  plannedCount: number;
  attemptedCount: number;
  downloadedCount: number;
  skippedExistingCount: number;
  failedCount: number;
  dryRun: boolean;
  manifests: PublicKlineDownloadManifest[];
  failures: KlineDownloadFailure[];
  reportPath: string;
  failureRegistryPath: string;
  warnings: string[];
}

function outDir(config: PublicKlineBatchDownloadConfig): string {
  const workspace = getKlineWorkspacePaths(config.projectRoot ?? ".");
  return join(config.outRoot ?? join(workspace.rawDownloadsDir, "binance"), config.market);
}

export function buildPublicKlineBatchTasks(config: PublicKlineBatchDownloadConfig): PublicKlineBatchTask[] {
  const tasks = config.symbols.flatMap((symbol) => config.intervals.flatMap((interval) => config.months.map((month) => {
    const url = buildPublicBinanceKlineUrl({ market: config.market, symbol, interval, month });
    const rawPath = join(outDir(config), basename(url));
    return { market: config.market, symbol, interval, month, url, rawPath, existing: existsSync(rawPath) };
  })));
  return tasks.slice(0, config.maxFiles ?? tasks.length);
}

function saveBatchReport(report: Omit<PublicKlineBatchDownloadReport, "reportPath" | "failureRegistryPath">, projectRoot = "."): PublicKlineBatchDownloadReport {
  const workspace = getKlineWorkspacePaths(projectRoot);
  const reportPath = join(workspace.indexesDir, `public_kline_batch_download_${report.batchId}.json`);
  const failureRegistryPath = saveKlineDownloadFailureRegistry(buildKlineDownloadFailureRegistry(report.failures), projectRoot);
  mkdirSync(dirname(reportPath), { recursive: true });
  const full = { ...report, reportPath, failureRegistryPath };
  writeFileSync(reportPath, `${JSON.stringify(full, null, 2)}\n`);
  return full;
}

export async function runPublicKlineBatchDownload(config: PublicKlineBatchDownloadConfig): Promise<PublicKlineBatchDownloadReport> {
  const projectRoot = config.projectRoot ?? ".";
  const tasks = buildPublicKlineBatchTasks(config);
  const manifests: PublicKlineDownloadManifest[] = [];
  const failures: KlineDownloadFailure[] = [];
  let attemptedCount = 0;
  let downloadedCount = 0;
  let skippedExistingCount = 0;
  const retryCount = config.retryCount ?? 0;
  mkdirSync(outDir(config), { recursive: true });
  for (const task of tasks) {
    if (config.dryRun) continue;
    if (config.skipExisting !== false && task.existing && !config.overwrite) {
      skippedExistingCount += 1;
    }
    attemptedCount += 1;
    let manifest: PublicKlineDownloadManifest | null = null;
    for (let attempt = 0; attempt <= retryCount; attempt += 1) {
      manifest = await downloadPublicBinanceKlines({
        market: task.market,
        symbol: task.symbol,
        interval: task.interval,
        start: task.month,
        end: task.month,
        out: outDir(config),
        projectRoot,
        overwrite: Boolean(config.overwrite),
        extract: true
      });
      if (manifest.status !== "failed") break;
      if ((config.retryDelayMs ?? 0) > 0) await new Promise((resolve) => setTimeout(resolve, config.retryDelayMs));
    }
    if (manifest) {
      manifests.push(manifest);
      if (manifest.status === "downloaded") downloadedCount += manifest.rawFiles.length;
      if (manifest.status === "skipped_existing") skippedExistingCount += manifest.rawFiles.length;
      if (manifest.status === "failed") {
        failures.push(createKlineDownloadFailure({
          sourceId: "binance_public_data",
          symbol: task.symbol,
          interval: task.interval,
          month: task.month,
          attemptedUrl: task.url,
          errorMessage: manifest.warnings.join(";") || "download_failed",
          retryCount,
          finalStatus: "failed"
        }));
        if (config.failFast) break;
      }
    }
  }
  return saveBatchReport({
    batchId: `batch_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    plannedCount: tasks.length,
    attemptedCount,
    downloadedCount,
    skippedExistingCount,
    failedCount: failures.length,
    dryRun: Boolean(config.dryRun),
    manifests,
    failures,
    warnings: failures.length > 0 ? ["some_downloads_failed"] : []
  }, projectRoot);
}
