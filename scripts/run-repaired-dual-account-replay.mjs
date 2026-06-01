#!/usr/bin/env node
import { runRepairedDualAccountBatchReplay } from "../src/lib/repairedDualAccountReplay.ts";

function parseArgs(argv) {
  const args = { inputDir: "k线数据分析/normalized/user_offline/", out: "k线数据分析/dual_account_replays_repaired/", candidateSet: "combined_repair_v1", maxDatasets: 4, failFast: false };
  for (let index = 2; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (key === "--input-dir") { args.inputDir = value; index += 1; }
    else if (key === "--out") { args.out = value; index += 1; }
    else if (key === "--candidate-set") { args.candidateSet = value; index += 1; }
    else if (key === "--max-datasets") { args.maxDatasets = Number(value); index += 1; }
    else if (key === "--fail-fast") { args.failFast = value === "true"; index += 1; }
  }
  return args;
}

const args = parseArgs(process.argv);
const result = runRepairedDualAccountBatchReplay({
  inputDir: args.inputDir,
  outDir: args.out,
  candidateSet: args.candidateSet,
  maxDatasets: args.maxDatasets,
  failFast: args.failFast
});
console.log(JSON.stringify({
  batchReplayId: result.batchReplayId,
  executedCount: result.executedCount,
  failedCount: result.failedCount,
  hedgeCycleCount: result.aggregateHedgeCycleMetrics.hedgeCycleCount,
  expectancyNet: result.aggregateHedgeCycleMetrics.hedgeCycleExpectancyNet,
  profitFactorNet: result.aggregateHedgeCycleMetrics.hedgeCycleProfitFactorNet,
  rebateDependency: result.aggregateRebateAudit.dependencyLevel,
  verdict: result.verdict,
  blockingReasons: result.blockingReasons
}, null, 2));
