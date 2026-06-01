#!/usr/bin/env node
import { runLowFrequencyBatchReplay } from "../src/lib/lowFrequencyRepairedReplay.ts";

function parseArgs(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token?.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) values.set(key, "true");
    else {
      values.set(key, next);
      index += 1;
    }
  }
  return values;
}

const args = parseArgs(process.argv.slice(2));
const result = runLowFrequencyBatchReplay({
  inputDir: args.get("input-dir") ?? "k线数据分析/normalized/user_offline/",
  outDir: args.get("out") ?? "k线数据分析/dual_account_replays_v3/",
  variantId: args.get("variant") ?? "combined_strict_v3",
  maxDatasets: args.get("max-datasets") ? Number(args.get("max-datasets")) : 4,
  failFast: String(args.get("fail-fast") ?? "false") === "true"
});

console.log(JSON.stringify({
  batchReplayId: result.batchReplayId,
  executedCount: result.executedCount,
  failedCount: result.failedCount,
  hedgeCycleCount: result.aggregateHedgeCycleMetrics.closedCycleCount,
  noTradeRate: result.noTradeAudit.noTradeRate,
  verdict: result.verdict,
  warnings: result.warnings
}, null, 2));
