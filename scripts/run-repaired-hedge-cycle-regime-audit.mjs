#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { buildHedgeCycleRegimeAudit, writeHedgeCycleRegimeAudit } from "../src/lib/hedgeCycleRegimeAudit.ts";

const stability = JSON.parse(readFileSync("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json", "utf8"));
const report = writeHedgeCycleRegimeAudit(
  buildHedgeCycleRegimeAudit(stability),
  "k线数据分析/indexes/repaired_hedge_cycle_regime_audit.json",
  "k线数据分析/dossiers/repaired_hedge_cycle_regime_audit.md"
);
console.log(JSON.stringify(report, null, 2));
