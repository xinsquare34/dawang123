#!/usr/bin/env node
import { runPhase20ResearchPassReaudit } from "../src/lib/phase20ResearchPassReaudit.ts";

const report = runPhase20ResearchPassReaudit();
console.log(JSON.stringify({
  verdict: report.verdict,
  stability: report.stability.verdict,
  regime: report.regime.verdict,
  timeframe: report.timeframe.verdict,
  robustness: report.robustness.verdict,
  eligibility: report.eligibility.eligibleForExpandedPaperReplay,
  promotion: report.promotion.verdict,
  reasons: report.reasons
}, null, 2));
