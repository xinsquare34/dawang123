#!/usr/bin/env node
import { runRepairedHedgeCycleReaudit } from "../src/lib/repairedHedgeCycleReaudit.ts";

const result = runRepairedHedgeCycleReaudit();
console.log(JSON.stringify({
  stability: result.stability.verdict,
  regime: result.regime.verdict,
  timeframe: result.timeframe.verdict,
  robustness: result.robustness.verdict,
  eligibility: result.eligibility.eligibleForExpandedPaperReplay,
  ranking: result.ranking.verdict,
  promotion: result.promotion.verdict
}, null, 2));
