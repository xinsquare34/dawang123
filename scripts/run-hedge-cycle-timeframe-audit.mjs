#!/usr/bin/env node
import { buildHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";
import { buildHedgeCycleTimeframeConsistency, writeHedgeCycleTimeframeConsistency } from "../src/lib/hedgeCycleTimeframeConsistency.ts";
const report = writeHedgeCycleTimeframeConsistency(buildHedgeCycleTimeframeConsistency(buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays")));
console.log(JSON.stringify(report, null, 2));
