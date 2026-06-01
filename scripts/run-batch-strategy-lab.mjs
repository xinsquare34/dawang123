#!/usr/bin/env node
import { runBatchStrategyLab, dryRunBatchStrategyLab, summarizeBatchStrategyLab } from "../src/lib/batchStrategyLabRunner.ts";
import { getKlineWorkspacePaths, KLINE_WORKSPACE_NAME } from "../src/lib/klineWorkspace.ts";
import { buildStrategyLabResultIndex } from "../src/lib/strategyLabResultIndex.ts";

function parseArgs(argv) {
  const out = {
    inputDir: "data/user_offline/",
    outputDir: "data/research/strategy_lab_runs/",
    strategyFamily: "trend_momentum",
    strategyVersionId: "trend_momentum_v1",
    costScenario: "normal_exchange_cost",
    dryRun: false,
    failFast: false
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--input-dir" && value) { out.inputDir = value; index += 1; }
    else if (token === "--out" && value) { out.outputDir = value; index += 1; }
    else if (token === "--strategy-family" && value) { out.strategyFamily = value; index += 1; }
    else if (token === "--strategy-version" && value) { out.strategyVersionId = value; index += 1; }
    else if (token === "--cost-scenario" && value) { out.costScenario = value; index += 1; }
    else if (token === "--max-datasets" && value) { out.maxDatasets = Number(value); index += 1; }
    else if (token === "--symbol" && value) { out.symbol = value; index += 1; }
    else if (token === "--timeframe" && value) { out.timeframe = value; index += 1; }
    else if (token === "--fail-fast" && value) { out.failFast = value === "true"; index += 1; }
    else if (token === "--dry-run") out.dryRun = true;
  }
  return out;
}

export { parseArgs };

function maybeWriteKlineIndex(outputDir) {
  if (!outputDir.includes(KLINE_WORKSPACE_NAME)) return null;
  const workspaceRoot = outputDir.slice(0, outputDir.indexOf(KLINE_WORKSPACE_NAME));
  const paths = getKlineWorkspacePaths(workspaceRoot || ".");
  const index = buildStrategyLabResultIndex(paths.strategyLabRunsDir, `${paths.indexesDir}/strategy_lab_result_index.json`);
  return { path: `${paths.indexesDir}/strategy_lab_result_index.json`, runCount: index.runCount, warnings: index.warnings };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = parseArgs(process.argv.slice(2));
  const result = config.dryRun ? dryRunBatchStrategyLab(config) : runBatchStrategyLab(config);
  const strategyLabResultIndex = maybeWriteKlineIndex(config.outputDir);
  console.log(JSON.stringify({
    status: result.auditStatus,
    catalogSummary: {
      datasetCount: result.datasetCount,
      readyCount: result.readyCount,
      executedCount: result.executedCount,
      skippedCount: result.skippedCount,
      failedCount: result.failedCount
    },
    summary: summarizeBatchStrategyLab(result),
    batchDossierPath: result.batchDossierPath,
    batchJsonPath: result.batchJsonPath,
    strategyLabResultIndex,
    warnings: result.warnings,
    nextActions: result.executedCount === 0
      ? ["provide user offline CSV/meta or rerun without restrictive filters"]
      : ["review generated dossiers", "run node scripts/audit-safety.mjs", "run node scripts/audit-research.mjs"],
    safetyBoundary: "local offline research only; no network; no live execution"
  }, null, 2));
}
