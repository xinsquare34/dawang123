#!/usr/bin/env node
import { writePhase26FOosRevalidationArtifacts } from "../src/lib/phase26fOosRevalidation.ts";

const report = writePhase26FOosRevalidationArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  sourceStrategyVersion: report.sourceStrategyVersion,
  verdict: report.verdict,
  allowPhase27: report.allowPhase27,
  hasOosCycles: report.oosChecks.hasOosCycles,
  testNetWithoutRebatePositive: report.oosChecks.testNetWithoutRebatePositive,
  walkForwardHasEnoughWindows: report.oosChecks.walkForwardHasEnoughWindows,
  noTradeNotOverfiltered: report.oosChecks.noTradeNotOverfiltered,
  reportPath: "k线数据分析/indexes/phase26f_oos_revalidation.json",
  dossierPath: "k线数据分析/dossiers/phase26f_oos_revalidation.md",
  noLiveExecution: report.noLiveExecution
}, null, 2));
