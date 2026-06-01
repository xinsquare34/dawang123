#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { createDownloadedDatasetManifest, saveDownloadedDatasetManifest } from "../src/lib/downloadedDatasetManifest.ts";
import { normalizeFromDownloadManifest } from "../src/lib/publicDataNormalizationPipeline.ts";

function parseArgs(argv) {
  const out = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--manifest" && value) { out.manifest = value; index += 1; }
  }
  if (!out.manifest) throw new Error("missing required --manifest");
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(readFileSync(args.manifest, "utf8"));
  const result = normalizeFromDownloadManifest(manifest);
  const downloadedManifest = createDownloadedDatasetManifest({
    sourceId: manifest.sourceId,
    sourceUrl: manifest.sourceUrl,
    downloadManifestPath: args.manifest,
    normalizedCsvPath: result.normalizedCsvPath,
    metaPath: result.metaPath,
    symbol: manifest.symbol,
    interval: manifest.interval,
    start: manifest.start,
    end: manifest.end,
    rowCount: result.rowCount,
    sha256Raw: Object.values(manifest.sha256 ?? {})[0] ?? "missing_raw_hash",
    sha256Normalized: result.sha256Normalized,
    provenanceStatus: "valid",
    warnings: result.warnings
  });
  const downloadedDatasetManifestPath = saveDownloadedDatasetManifest(downloadedManifest);
  console.log(JSON.stringify({
    status: result.verdict,
    normalizedCsvPath: result.normalizedCsvPath,
    metaPath: result.metaPath,
    rowCount: result.rowCount,
    qualityReportPath: result.qualityReportPath,
    downloadedDatasetManifestId: downloadedManifest.datasetId,
    downloadedDatasetManifestPath,
    warnings: result.warnings,
    nextCommand: `node scripts/run-single-strategy-lab.mjs --csv "${result.normalizedCsvPath}" --meta "${result.metaPath}" --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out "k线数据分析/strategy_lab_runs/"`,
    safetyBoundary: "offline normalization only; no login; no credential material; no order data"
  }, null, 2));
  if (result.verdict === "blocked") process.exit(2);
}
