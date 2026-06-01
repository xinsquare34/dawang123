#!/usr/bin/env node
import { runPhase21ExpandedReplay } from "../src/lib/phase21ExpandedPaperReplay.ts";

function parseArgs(argv) {
  const out = {
    inputDir: "k线数据分析/normalized/user_offline/",
    outDir: "k线数据分析/dual_account_replays_phase21/",
    maxDatasets: 4
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--input-dir" && value) { out.inputDir = value; index += 1; }
    else if (token === "--out" && value) { out.outDir = value; index += 1; }
    else if (token === "--max-datasets" && value) { out.maxDatasets = Number(value); index += 1; }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const result = runPhase21ExpandedReplay(args);
  console.log(JSON.stringify({
    datasetCount: result.datasetCount,
    primaryExecutedCount: result.primaryExecutedCount,
    diagnosticExecutedCount: result.diagnosticExecutedCount,
    primaryCycleCount: result.primaryMetrics.hedgeCycleCount,
    diagnosticCycleCount: result.diagnosticMetrics.hedgeCycleCount,
    verdict: result.verdict,
    warnings: result.warnings,
    blockingReasons: result.blockingReasons
  }, null, 2));
}

