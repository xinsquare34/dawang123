#!/usr/bin/env node
import { runDualAccountBatchReplay, dryRunDualAccountBatchReplay, summarizeDualAccountBatchReplay } from "../src/lib/dualAccountBatchReplayRunner.ts";

export function parseDualAccountBatchReplayArgs(argv) {
  const args = { inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays/", strategyFamily: "dual_account_hedge_vol_capture", strategyVersion: "dual_account_hedge_v1", maxDatasets: 4, failFast: false, dryRun: false, rebateRate: 0.6, costScenario: "normal" };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    const next = argv[index + 1];
    if (item === "--input-dir" && next) args.inputDir = next;
    if (item === "--out" && next) args.outDir = next;
    if (item === "--strategy-family" && next) args.strategyFamily = next;
    if (item === "--strategy-version" && next) args.strategyVersion = next;
    if (item === "--max-datasets" && next) args.maxDatasets = Number(next);
    if (item === "--fail-fast" && next) args.failFast = next === "true";
    if (item === "--dry-run") args.dryRun = true;
    if (item === "--rebate-rate" && next) args.rebateRate = Number(next);
    if (item === "--cost-scenario" && next) args.costScenario = next;
  }
  return args;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseDualAccountBatchReplayArgs(process.argv.slice(2));
  const result = args.dryRun ? dryRunDualAccountBatchReplay(args) : runDualAccountBatchReplay(args);
  console.log(JSON.stringify({ summary: "batchReplayId" in result ? summarizeDualAccountBatchReplay(result) : "dry_run", result }, null, 2));
}
