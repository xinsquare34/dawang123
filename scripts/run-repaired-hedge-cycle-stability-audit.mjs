#!/usr/bin/env node
import { buildHedgeCycleStabilityAudit, writeHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";

const report = writeHedgeCycleStabilityAudit(
  buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays_repaired"),
  "k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json",
  "k线数据分析/dossiers/repaired_hedge_cycle_stability_audit.md"
);
console.log(JSON.stringify(report, null, 2));
