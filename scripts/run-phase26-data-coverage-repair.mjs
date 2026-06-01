#!/usr/bin/env node
import { buildPhase26DataCoverageRepairReport, writePhase26DataCoverageRepairArtifacts } from "../src/lib/phase26DataCoverageRepair.ts";

function parseArgs(argv) {
  const out = { months: undefined };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--months" && value) {
      out.months = value.split(",").map((item) => item.trim()).filter(Boolean);
      index += 1;
    }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const report = writePhase26DataCoverageRepairArtifacts(buildPhase26DataCoverageRepairReport({ targetMonths: args.months }));
  console.log(JSON.stringify({
    phase: report.phase,
    objective: report.objective,
    targetMonths: report.target.targetMonths,
    existingPrimaryCells: report.existingPrimaryCells.length,
    missingPrimaryCells: report.missingPrimaryCells.length,
    dataReadyForV41Replay: report.dataReadyForV41Replay,
    batchDownloadCommand: report.batchDownloadCommand,
    normalizationCommand: report.normalizationCommand,
    warnings: report.warnings,
    reportPath: "k线数据分析/indexes/phase26_data_coverage_repair.json",
    dossierPath: "k线数据分析/dossiers/phase26_data_coverage_repair.md",
    safetyBoundary: "public historical data only; no login; no credential material; no account access; no order execution"
  }, null, 2));
}
