#!/usr/bin/env node
import { buildHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";
import { buildHedgeCycleRegimeAudit, writeHedgeCycleRegimeAudit } from "../src/lib/hedgeCycleRegimeAudit.ts";
const report = writeHedgeCycleRegimeAudit(buildHedgeCycleRegimeAudit(buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays")));
console.log(JSON.stringify(report, null, 2));
