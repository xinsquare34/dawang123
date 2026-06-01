#!/usr/bin/env node
import { runRelativeValueHedgeV41, writeRelativeValueHedgeV41Dossier } from "../src/lib/relativeValueHedgeV41.ts";

function readArg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const inputDir = readArg("--input-dir", "k线数据分析/normalized/user_offline");
  const outputRoot = readArg("--out", "k线数据分析/dual_account_replays_v4_1");
  const report = runRelativeValueHedgeV41({ inputDir, outputRoot });
  writeRelativeValueHedgeV41Dossier(report);
  console.log(JSON.stringify({
    strategyVersion: report.strategyVersion,
    primaryTimeframe: report.primaryTimeframe,
    targetMonths: report.dataCoverage.targetMonths,
    btc15mRows: report.dataCoverage.btc15mRows,
    eth15mRows: report.dataCoverage.eth15mRows,
    primaryCycleCount: report.primarySummary.cycleCount,
    expectancyNet: report.primarySummary.expectancyNet,
    profitFactorNet: report.primarySummary.profitFactorNet,
    netWithoutRebate: report.primarySummary.netWithoutRebate,
    rebateDependency: report.primarySummary.rebateDependency,
    churnRisk: report.primarySummary.churnRisk,
    verdict: report.verdict,
    noLiveExecution: report.noLiveExecution,
    outputRoot,
    reportPath: "k线数据分析/indexes/phase26_relative_value_hedge_v4_1_report.json",
    dossierPath: "k线数据分析/dossiers/phase26_relative_value_hedge_v4_1_dossier.md"
  }, null, 2));
}
