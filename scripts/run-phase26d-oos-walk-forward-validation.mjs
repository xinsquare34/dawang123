#!/usr/bin/env node
import { writePhase26DOosWalkForwardArtifacts } from "../src/lib/phase26dOosWalkForwardValidation.ts";

if (import.meta.url === `file://${process.argv[1]}`) {
  const report = writePhase26DOosWalkForwardArtifacts();
  console.log(JSON.stringify({
    phase: report.phase,
    sourceStrategyVersion: report.sourceStrategyVersion,
    verdict: report.verdict,
    hasOosCycles: report.oosChecks.hasOosCycles,
    trainNetWithoutRebatePositive: report.oosChecks.trainNetWithoutRebatePositive,
    testNetWithoutRebatePositive: report.oosChecks.testNetWithoutRebatePositive,
    walkForwardHasEnoughWindows: report.oosChecks.walkForwardHasEnoughWindows,
    profitFactorLossDenominatorObserved: report.oosChecks.profitFactorLossDenominatorObserved,
    noTradeNotOverfiltered: report.oosChecks.noTradeNotOverfiltered,
    warnings: report.warnings,
    reportPath: "k线数据分析/indexes/phase26d_oos_walk_forward_validation.json",
    dossierPath: "k线数据分析/dossiers/phase26d_oos_walk_forward_validation.md",
    noLiveExecution: report.noLiveExecution
  }, null, 2));
}
