#!/usr/bin/env node
import { runPhase20ResearchPassReplay } from "../src/lib/phase20ResearchPassReplay.ts";

function parseArgs(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token?.startsWith("--")) continue;
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) values.set(token.slice(2), "true");
    else {
      values.set(token.slice(2), next);
      index += 1;
    }
  }
  return values;
}

const args = parseArgs(process.argv.slice(2));
const result = runPhase20ResearchPassReplay({
  inputDir: args.get("input-dir") ?? "k线数据分析/normalized/user_offline/",
  outDir: args.get("out") ?? "k线数据分析/dual_account_replays_phase20/",
  maxDatasets: args.get("max-datasets") ? Number(args.get("max-datasets")) : 4,
  failFast: String(args.get("fail-fast") ?? "false") === "true"
});

console.log(JSON.stringify({
  batchReplayId: result.batchReplayId,
  primaryExecutedCount: result.primaryExecutedCount,
  diagnosticExecutedCount: result.diagnosticExecutedCount,
  primaryCycleCount: result.primaryMetrics.closedCycleCount,
  diagnosticCycleCount: result.diagnosticMetrics.closedCycleCount,
  verdict: result.verdict,
  blockingReasons: result.blockingReasons
}, null, 2));
