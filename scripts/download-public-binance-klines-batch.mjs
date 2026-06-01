#!/usr/bin/env node
import { runPublicKlineBatchDownload } from "../src/lib/publicKlineBatchDownloader.ts";

function list(value, fallback = []) {
  return value ? String(value).split(",").map((item) => item.trim()).filter(Boolean) : fallback;
}

function parseArgs(argv) {
  const out = {
    market: "spot",
    symbols: ["BTCUSDT", "ETHUSDT"],
    intervals: ["5m", "15m"],
    months: ["2026-03", "2026-04"],
    outRoot: "k线数据分析/raw_downloads/binance/",
    maxFiles: 8,
    overwrite: false,
    dryRun: false,
    failFast: false,
    retryCount: 0,
    retryDelayMs: 0,
    skipExisting: true
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--market" && value) { out.market = value; index += 1; }
    else if (token === "--symbols" && value) { out.symbols = list(value); index += 1; }
    else if (token === "--intervals" && value) { out.intervals = list(value); index += 1; }
    else if (token === "--months" && value) { out.months = list(value); index += 1; }
    else if (token === "--out-root" && value) { out.outRoot = value; index += 1; }
    else if (token === "--max-files" && value) { out.maxFiles = Number(value); index += 1; }
    else if (token === "--overwrite" && value) { out.overwrite = value === "true"; index += 1; }
    else if (token === "--dry-run") out.dryRun = true;
    else if (token === "--fail-fast" && value) { out.failFast = value === "true"; index += 1; }
    else if (token === "--retry-count" && value) { out.retryCount = Number(value); index += 1; }
    else if (token === "--retry-delay-ms" && value) { out.retryDelayMs = Number(value); index += 1; }
    else if (token === "--skip-existing" && value) { out.skipExisting = value !== "false"; index += 1; }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const report = await runPublicKlineBatchDownload(parseArgs(process.argv.slice(2)));
  console.log(JSON.stringify({
    status: report.failedCount > 0 ? "WARNING" : "PASS",
    plannedCount: report.plannedCount,
    attemptedCount: report.attemptedCount,
    downloadedCount: report.downloadedCount,
    skippedExistingCount: report.skippedExistingCount,
    failedCount: report.failedCount,
    reportPath: report.reportPath,
    failureRegistryPath: report.failureRegistryPath,
    warnings: report.warnings,
    nextCommand: "node scripts/normalize-public-kline-batch.mjs --manifest-root \"k线数据分析/manifests/download_manifests/\"",
    safetyBoundary: "public static file download only; no login; no credential material; no account access; no order execution"
  }, null, 2));
  if (report.failedCount > 0 && report.manifests.length === 0) process.exit(2);
}
