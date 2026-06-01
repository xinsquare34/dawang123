#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { buildHedgeCycleTimeframeConsistency, writeHedgeCycleTimeframeConsistency } from "../src/lib/hedgeCycleTimeframeConsistency.ts";

const stability = JSON.parse(readFileSync("k线数据分析/indexes/v3_hedge_cycle_stability_audit.json", "utf8"));
const report = writeHedgeCycleTimeframeConsistency(
  buildHedgeCycleTimeframeConsistency(stability),
  "k线数据分析/indexes/v3_hedge_cycle_timeframe_consistency.json",
  "k线数据分析/dossiers/v3_hedge_cycle_timeframe_consistency.md"
);
console.log(JSON.stringify({ verdict: report.verdict, consistencyScore: report.consistencyScore, conflictWarnings: report.conflictWarnings }, null, 2));
