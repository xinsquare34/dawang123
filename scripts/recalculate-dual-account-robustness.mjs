#!/usr/bin/env node
import { buildHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";
import { buildHedgeCycleRegimeAudit } from "../src/lib/hedgeCycleRegimeAudit.ts";
import { buildHedgeCycleTimeframeConsistency } from "../src/lib/hedgeCycleTimeframeConsistency.ts";
import { calculateDualAccountRobustness, writeDualAccountRobustnessScore } from "../src/lib/dualAccountRobustnessScore.ts";
const stability = buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays");
const regime = buildHedgeCycleRegimeAudit(stability);
const timeframe = buildHedgeCycleTimeframeConsistency(stability);
const score = writeDualAccountRobustnessScore(calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: stability.datasetCount > 0 }));
console.log(JSON.stringify(score, null, 2));
