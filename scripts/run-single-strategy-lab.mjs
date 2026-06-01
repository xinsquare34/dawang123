#!/usr/bin/env node
import { runRealDatasetStrategyLab } from "../src/lib/realDatasetStrategyLabRunner.ts";
import { getKlineWorkspacePaths, KLINE_WORKSPACE_NAME } from "../src/lib/klineWorkspace.ts";
import { buildStrategyLabResultIndex } from "../src/lib/strategyLabResultIndex.ts";
import { validateUserOfflineDataPair } from "../src/lib/userOfflineDataIntake.ts";

function parseArgs(argv) {
  const out = {
    strategyFamily: "trend_momentum",
    strategyVersionId: "trend_momentum_v1",
    outputDir: "data/research/strategy_lab_runs/",
    costScenario: "normal_exchange_cost"
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--csv" && value) { out.csvPath = value; index += 1; }
    else if (token === "--meta" && value) { out.metaPath = value; index += 1; }
    else if (token === "--strategy-family" && value) { out.strategyFamily = value; index += 1; }
    else if (token === "--strategy-version" && value) { out.strategyVersionId = value; index += 1; }
    else if (token === "--out" && value) { out.outputDir = value; index += 1; }
    else if (token === "--cost-scenario" && value) { out.costScenario = value; index += 1; }
  }
  if (!out.csvPath) throw new Error("missing required --csv");
  if (!out.metaPath) throw new Error("missing required --meta");
  return out;
}

function printAndExit(payload, code) {
  const text = JSON.stringify(payload, null, 2);
  if (code === 0) console.log(text);
  else console.error(text);
  process.exit(code);
}

function maybeWriteKlineStrategyLabIndex(outputDir) {
  if (!outputDir.includes(KLINE_WORKSPACE_NAME)) return null;
  const workspaceRoot = outputDir.slice(0, outputDir.indexOf(KLINE_WORKSPACE_NAME));
  const paths = getKlineWorkspacePaths(workspaceRoot || ".");
  const index = buildStrategyLabResultIndex(paths.strategyLabRunsDir, `${paths.indexesDir}/strategy_lab_result_index.json`);
  return {
    path: `${paths.indexesDir}/strategy_lab_result_index.json`,
    runCount: index.runCount,
    warnings: index.warnings
  };
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const intake = validateUserOfflineDataPair(args.csvPath, args.metaPath);
    if (!intake.readyForTrial) {
      printAndExit({
        status: "WARNING",
        verdict: "waiting_for_user_data",
        blockingReasons: intake.blockingReasons,
        warnings: intake.warnings,
        nextActions: ["fix CSV/meta pair before running Strategy Lab"],
        safetyBoundary: "local files only; no network; no live execution"
      }, 2);
    }
    const result = runRealDatasetStrategyLab(args);
    const strategyLabResultIndex = maybeWriteKlineStrategyLabIndex(args.outputDir);
    printAndExit({
      status: result.verdict.toUpperCase(),
      datasetManifestId: result.datasetManifest?.datasetId ?? null,
      experimentId: result.experimentRecord?.experimentId ?? null,
      strategyVersionId: result.strategyVersion?.version ?? args.strategyVersionId,
      dossierPath: result.dossierPath,
      dossierJsonPath: result.dossierJsonPath,
      strategyLabResultIndex,
      candidatePromotionVerdict: result.promotionDecision?.verdict ?? "not_run",
      artifactCount: result.artifactManifestUpdate?.totalCount ?? 0,
      warnings: result.warnings,
      blockingReasons: result.blockingReasons,
      nextActions: ["review Strategy Lab dossier", "run node scripts/audit-safety.mjs", "run node scripts/audit-research.mjs"],
      safetyBoundary: "Research / Backtest / Paper / Testnet-ready / No Live Execution"
    }, result.verdict === "blocked" ? 2 : 0);
  } catch (error) {
    printAndExit({ status: "BLOCKED", error: error instanceof Error ? error.message : String(error) }, 2);
  }
}
