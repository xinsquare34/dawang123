import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export type PublicBinanceMarket = "spot" | "futures";
export type PublicKlineInterval = "1m" | "5m" | "15m" | "1h";

export interface PublicKlineDownloadManifest {
  sourceId: "binance_public_data";
  sourceUrl: string;
  market: PublicBinanceMarket;
  symbol: string;
  interval: PublicKlineInterval;
  start: string;
  end: string;
  downloadedAt: string;
  rawFiles: string[];
  extractedFiles: string[];
  sha256: Record<string, string>;
  rowCount: number;
  status: "downloaded" | "failed" | "skipped_existing" | "mocked";
  warnings: string[];
  workspaceRoot: "k线数据分析";
}

export interface DownloadPublicBinanceKlinesConfig {
  market: PublicBinanceMarket;
  symbol: string;
  interval: PublicKlineInterval;
  start: string;
  end: string;
  out?: string;
  projectRoot?: string;
  overwrite?: boolean;
  extract?: boolean;
}

function monthRange(start: string, end: string): string[] {
  const [startYear, startMonth] = start.split("-").map(Number);
  const [endYear, endMonth] = end.split("-").map(Number);
  if (!startYear || !startMonth || !endYear || !endMonth) throw new Error("month range must use YYYY-MM");
  const months: string[] = [];
  let year = startYear;
  let month = startMonth;
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

export function buildPublicBinanceKlineUrl(input: { market: PublicBinanceMarket; symbol: string; interval: PublicKlineInterval; month: string }): string {
  const marketPath = input.market === "spot" ? "data/spot" : "data/futures/um";
  return `https://data.binance.vision/${marketPath}/monthly/klines/${input.symbol}/${input.interval}/${input.symbol}-${input.interval}-${input.month}.zip`;
}

function rawDir(config: DownloadPublicBinanceKlinesConfig): string {
  const workspace = getKlineWorkspacePaths(config.projectRoot ?? ".");
  return config.out ?? join(workspace.rawDownloadsDir, "binance", config.market);
}

function extractedDir(config: DownloadPublicBinanceKlinesConfig): string {
  const workspace = getKlineWorkspacePaths(config.projectRoot ?? ".");
  return join(workspace.extractedDir, "binance", config.market, config.symbol, config.interval);
}

function manifestPath(config: DownloadPublicBinanceKlinesConfig): string {
  const workspace = getKlineWorkspacePaths(config.projectRoot ?? ".");
  return join(workspace.manifestsDir, "download_manifests", `${config.market}_${config.symbol}_${config.interval}_${config.start}_${config.end}.json`);
}

function countCsvRows(paths: string[]): number {
  return paths.filter((path) => path.endsWith(".csv") && existsSync(path))
    .reduce((sum, path) => sum + Math.max(0, readFileSync(path, "utf8").trim().split(/\r?\n/).length - 1), 0);
}

export function createPublicKlineDownloadManifest(input: Omit<PublicKlineDownloadManifest, "downloadedAt" | "workspaceRoot">): PublicKlineDownloadManifest {
  return { ...input, downloadedAt: new Date().toISOString(), workspaceRoot: "k线数据分析" };
}

async function downloadOne(url: string, filePath: string, overwrite: boolean): Promise<"downloaded" | "skipped_existing"> {
  if (existsSync(filePath) && !overwrite) return "skipped_existing";
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download_failed:${response.status}:${url}`);
  const arrayBuffer = await response.arrayBuffer();
  writeFileSync(filePath, Buffer.from(arrayBuffer));
  return "downloaded";
}

function extractZip(zipPath: string, destination: string): string[] {
  mkdirSync(destination, { recursive: true });
  const result = spawnSync("unzip", ["-o", zipPath, "-d", destination], { encoding: "utf8" });
  if (result.status !== 0) return [];
  const expected = join(destination, basename(zipPath).replace(/\.zip$/i, ".csv"));
  return existsSync(expected) ? [expected] : [];
}

export async function downloadPublicBinanceKlines(config: DownloadPublicBinanceKlinesConfig): Promise<PublicKlineDownloadManifest> {
  const months = monthRange(config.start, config.end);
  const outDir = rawDir(config);
  const extractDir = extractedDir(config);
  mkdirSync(outDir, { recursive: true });
  mkdirSync(extractDir, { recursive: true });
  mkdirSync(join(getKlineWorkspacePaths(config.projectRoot ?? ".").manifestsDir, "download_manifests"), { recursive: true });
  const rawFiles: string[] = [];
  const extractedFiles: string[] = [];
  const sha256: Record<string, string> = {};
  const warnings: string[] = [];
  let status: PublicKlineDownloadManifest["status"] = "downloaded";
  let lastUrl = "";
  try {
    for (const month of months) {
      const url = buildPublicBinanceKlineUrl({ market: config.market, symbol: config.symbol, interval: config.interval, month });
      lastUrl = url;
      const filePath = join(outDir, basename(url));
      const downloadStatus = await downloadOne(url, filePath, Boolean(config.overwrite));
      if (downloadStatus === "skipped_existing") status = "skipped_existing";
      rawFiles.push(filePath);
      sha256[filePath] = computeArtifactHash(readFileSync(filePath));
      if (config.extract !== false) {
        const extracted = extractZip(filePath, extractDir);
        if (extracted.length === 0) warnings.push(`extract_failed:${filePath}`);
        for (const path of extracted) {
          extractedFiles.push(path);
          sha256[path] = computeArtifactHash(readFileSync(path));
        }
      }
    }
  } catch (error) {
    warnings.push(error instanceof Error ? error.message : String(error));
    status = "failed";
  }
  const manifest = createPublicKlineDownloadManifest({
    sourceId: "binance_public_data",
    sourceUrl: lastUrl,
    market: config.market,
    symbol: config.symbol,
    interval: config.interval,
    start: config.start,
    end: config.end,
    rawFiles,
    extractedFiles,
    sha256,
    rowCount: countCsvRows(extractedFiles),
    status,
    warnings
  });
  writeFileSync(manifestPath(config), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}
