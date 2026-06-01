#!/usr/bin/env node
import { runRelativeValueHedgeV43, writeRelativeValueHedgeV43Dossier } from "../src/lib/relativeValueHedgeV43.ts";

function readArg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const inputDir = readArg("--input-dir", "k线数据分析/normalized/user_offline");
const outputRoot = readArg("--out", "k线数据分析/dual_account_replays_v4_3");

const report = runRelativeValueHedgeV43({ inputDir, outputRoot });
writeRelativeValueHedgeV43Dossier(report);

console.log(JSON.stringify({
  phase: "26-E",
  strategyVersion: report.strategyVersion,
  verdict: report.verdict,
  allowPhase26F: report.allowPhase26F,
  acceptedCycles: report.primarySummary.cycleCount,
  oosCycles: report.primarySummary.oosCycleCount,
  oosNetWithoutRebate: report.primarySummary.oosNetWithoutRebate,
  rebateDependency: report.primarySummary.rebateDependency,
  churnRisk: report.primarySummary.churnRisk,
  reportPath: "k线数据分析/indexes/phase26_relative_value_hedge_v4_3_report.json",
  dossierPath: "k线数据分析/dossiers/phase26_relative_value_hedge_v4_3_dossier.md",
  noLiveExecution: report.noLiveExecution
}, null, 2));
