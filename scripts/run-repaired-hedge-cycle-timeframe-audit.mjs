#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { buildHedgeCycleTimeframeConsistency, writeHedgeCycleTimeframeConsistency } from "../src/lib/hedgeCycleTimeframeConsistency.ts";

const stability = JSON.parse(readFileSync("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json", "utf8"));
const report = writeHedgeCycleTimeframeConsistency(
  buildHedgeCycleTimeframeConsistency(stability),
  "k线数据分析/indexes/repaired_hedge_cycle_timeframe_consistency.json",
  "k线数据分析/dossiers/repaired_hedge_cycle_timeframe_consistency.md"
);
console.log(JSON.stringify(report, null, 2));
