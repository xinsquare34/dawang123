#!/usr/bin/env node
import { runPhase21ExpandedReaudit } from "../src/lib/phase21ExpandedPaperReplay.ts";

function parseArgs(argv) {
  const out = { root: "k线数据分析/dual_account_replays_phase21" };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--root" && value) { out.root = value; index += 1; }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const report = runPhase21ExpandedReaudit(parseArgs(process.argv.slice(2)).root);
  console.log(JSON.stringify({
    verdict: report.verdict,
    stability: report.stability.verdict,
    regime: report.regime.verdict,
    timeframe: report.timeframe.verdict,
    robustness: report.robustness.verdict,
    eligibility: report.eligibility.eligibleForExpandedPaperReplay,
    promotion: report.promotion.verdict,
    warnings: report.warnings,
    blockingReasons: report.blockingReasons
  }, null, 2));
}

