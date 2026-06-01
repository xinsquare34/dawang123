import { runBatchRealDatasetTrials } from "../src/lib/batchRealDatasetTrial.ts";

function parseArgs(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    if (!token.startsWith("--")) continue;
    if (token === "--dry-run") {
      values.set("dryRun", "true");
      continue;
    }
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`missing value for ${token}`);
    values.set(token.slice(2), value);
    index += 1;
  }
  return values;
}

const args = parseArgs(process.argv.slice(2));
const result = runBatchRealDatasetTrials({
  inputDir: args.get("input-dir") ?? "data/user_offline",
  outputDir: args.get("out") ?? "data/research/real_offline_trials",
  strategyName: "Trend Momentum",
  strategyVersionId: args.get("strategy") ?? "trend_momentum_v1",
  parameterSet: { adx: 20, volumeRatio: 1.2 },
  costScenario: args.get("cost") ?? "normal_exchange_cost",
  maxDatasets: args.get("max") ? Number(args.get("max")) : undefined,
  dryRun: args.get("dryRun") === "true"
});

console.log(JSON.stringify({
  batchId: result.batchId,
  auditStatus: result.auditStatus,
  datasetCount: result.datasetCount,
  executedCount: result.executedCount,
  skippedCount: result.skippedCount,
  failedCount: result.failedCount,
  batchDossierPath: result.batchDossierPath,
  batchJsonPath: result.batchJsonPath,
  skippedReasons: result.skippedReasons,
  failures: result.failures
}, null, 2));
