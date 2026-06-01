#!/usr/bin/env node
import { normalizePublicKlineBatch } from "../src/lib/publicKlineBatchNormalizer.ts";
import { buildKlineCoverageMatrix, saveKlineCoverageMatrix } from "../src/lib/klineCoverageMatrix.ts";
import { listKlineDatasetVersionLocks } from "../src/lib/klineDatasetVersionLock.ts";
import { auditKlineOverlap, saveKlineOverlapAudit } from "../src/lib/klineOverlapAudit.ts";
import { buildKlineWorkspaceDatasetCatalog, saveKlineWorkspaceDatasetCatalog } from "../src/lib/klineWorkspaceDatasetCatalog.ts";
import { buildKlineWorkspaceIndex, saveKlineWorkspaceIndex } from "../src/lib/klineWorkspaceIndex.ts";

function parseArgs(argv) {
  const out = { manifestRoot: "k线数据分析/manifests/download_manifests/" };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if ((token === "--manifest-root" || token === "--input-root") && value) { out.manifestRoot = value; index += 1; }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const report = normalizePublicKlineBatch({ manifestRoot: args.manifestRoot });
  const catalog = buildKlineWorkspaceDatasetCatalog(".");
  const catalogPath = saveKlineWorkspaceDatasetCatalog(catalog);
  const coverage = buildKlineCoverageMatrix({ catalog, symbols: ["BTCUSDT", "ETHUSDT"], timeframes: ["5m", "15m"], months: ["2026-03", "2026-04"] });
  const coveragePath = saveKlineCoverageMatrix(coverage);
  const overlapPath = saveKlineOverlapAudit(listKlineDatasetVersionLocks(".").map(auditKlineOverlap));
  const workspaceIndexPath = saveKlineWorkspaceIndex(buildKlineWorkspaceIndex("."));
  console.log(JSON.stringify({
    status: report.normalizedCount > 0 ? "PASS" : "WARNING",
    normalizedCount: report.normalizedCount,
    reportPath: report.reportPath,
    catalogPath,
    coveragePath,
    overlapPath,
    workspaceIndexPath,
    warnings: [...report.warnings, ...catalog.warnings, ...coverage.warnings],
    nextCommand: "node scripts/run-batch-strategy-lab.mjs --input-dir \"k线数据分析/normalized/user_offline/\" --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out \"k线数据分析/strategy_lab_runs/\" --max-datasets 8",
    safetyBoundary: "offline normalization only; no live execution"
  }, null, 2));
}
