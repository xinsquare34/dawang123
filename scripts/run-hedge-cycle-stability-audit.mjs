#!/usr/bin/env node
import { buildHedgeCycleStabilityAudit, writeHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";
const report = writeHedgeCycleStabilityAudit(buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays"));
console.log(JSON.stringify(report, null, 2));
