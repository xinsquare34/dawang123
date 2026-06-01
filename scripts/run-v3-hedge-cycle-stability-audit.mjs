#!/usr/bin/env node
import { buildHedgeCycleStabilityAudit, writeHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";

const report = writeHedgeCycleStabilityAudit(
  buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays_v3"),
  "k线数据分析/indexes/v3_hedge_cycle_stability_audit.json",
  "k线数据分析/dossiers/v3_hedge_cycle_stability_audit.md"
);
console.log(JSON.stringify({ verdict: report.verdict, datasetCount: report.datasetCount, stabilityScore: report.stabilityScore, reasons: report.reasons }, null, 2));
