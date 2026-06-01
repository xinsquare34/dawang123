#!/usr/bin/env node
import { runRelativeValueHedgeV42, writeRelativeValueHedgeV42Dossier } from "../src/lib/relativeValueHedgeV42.ts";

function readArg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const inputDir = readArg("--input-dir", "k线数据分析/normalized/user_offline");
  const outputRoot = readArg("--out", "k线数据分析/dual_account_replays_v4_2");
  const report = runRelativeValueHedgeV42({ inputDir, outputRoot });
  writeRelativeValueHedgeV42Dossier(report);
  console.log(JSON.stringify({
    strategyVersion: report.strategyVersion,
    sourceStrategyVersion: report.sourceStrategyVersion,
    primaryTimeframe: report.primaryTimeframe,
    acceptedCycleCount: report.primarySummary.cycleCount,
    rejectedCycleCount: report.rejectedCycleCount,
    expectancyNet: report.primarySummary.expectancyNet,
    profitFactorNet: report.primarySummary.profitFactorNet,
    netWithoutRebate: report.primarySummary.netWithoutRebate,
    rebateDependency: report.primarySummary.rebateDependency,
    churnRisk: report.primarySummary.churnRisk,
    turnoverToNetProfitRatio: report.primarySummary.turnoverToNetProfitRatio,
    feeToGrossEdgeRatio: report.primarySummary.feeToGrossEdgeRatio,
    verdict: report.verdict,
    noLiveExecution: report.noLiveExecution,
    outputRoot,
    reportPath: "k线数据分析/indexes/phase26_relative_value_hedge_v4_2_report.json",
    dossierPath: "k线数据分析/dossiers/phase26_relative_value_hedge_v4_2_dossier.md"
  }, null, 2));
}
