#!/usr/bin/env node
import { downloadPublicBinanceKlines } from "../src/lib/publicBinanceKlineDownloader.ts";

function parseArgs(argv) {
  const out = {
    market: "spot",
    symbol: "BTCUSDT",
    interval: "5m",
    start: "2026-04",
    end: "2026-04",
    out: undefined,
    overwrite: false,
    extract: true
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--market" && value) { out.market = value; index += 1; }
    else if (token === "--symbol" && value) { out.symbol = value; index += 1; }
    else if (token === "--interval" && value) { out.interval = value; index += 1; }
    else if (token === "--start" && value) { out.start = value; index += 1; }
    else if (token === "--end" && value) { out.end = value; index += 1; }
    else if (token === "--out" && value) { out.out = value; index += 1; }
    else if (token === "--overwrite" && value) { out.overwrite = value === "true"; index += 1; }
    else if (token === "--extract" && value) { out.extract = value !== "false"; index += 1; }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const manifest = await downloadPublicBinanceKlines(args);
  console.log(JSON.stringify({
    status: manifest.status,
    sourceUrl: manifest.sourceUrl,
    rawFiles: manifest.rawFiles,
    extractedFiles: manifest.extractedFiles,
    rowCount: manifest.rowCount,
    warnings: manifest.warnings,
    nextCommand: `node scripts/normalize-public-kline-data.mjs --manifest k线数据分析/manifests/download_manifests/${args.market}_${args.symbol}_${args.interval}_${args.start}_${args.end}.json`,
    safetyBoundary: "public static files only; no login; no credential material; no account data; no order data"
  }, null, 2));
  if (manifest.status === "failed") process.exit(2);
}
