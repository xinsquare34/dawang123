#!/usr/bin/env node
import { runRelativeValueHedgeV4, writeFullDeliveryRoadmap, writeRelativeValueHedgeV4Dossier } from "../src/lib/relativeValueHedgeV4.ts";

function readArg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const inputDir = readArg("--input-dir", "k线数据分析/normalized/user_offline");
  const outputRoot = readArg("--out", "k线数据分析/dual_account_replays_v4");
  const report = runRelativeValueHedgeV4({ inputDir, outputRoot });
  writeRelativeValueHedgeV4Dossier(report);
  writeFullDeliveryRoadmap();
  console.log(JSON.stringify({
    strategyVersion: report.strategyVersion,
    primaryTimeframe: report.primaryTimeframe,
    diagnosticTimeframe: report.diagnosticTimeframe,
    resultCount: report.results.length,
    primaryCycleCount: report.primarySummary.cycleCount,
    expectancyNet: report.primarySummary.expectancyNet,
    profitFactorNet: report.primarySummary.profitFactorNet,
    rebateDependency: report.primarySummary.rebateDependency,
    churnRisk: report.primarySummary.churnRisk,
    verdict: report.verdict,
    noLiveExecution: report.noLiveExecution,
    outputRoot,
    reportPath: "k线数据分析/indexes/phase25_relative_value_hedge_v4_report.json",
    dossierPath: "k线数据分析/dossiers/phase25_relative_value_hedge_v4_dossier.md"
  }, null, 2));
}
