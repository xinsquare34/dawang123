#!/usr/bin/env node
import { buildPhase31LossDenominatorValidationReport, writePhase31LossDenominatorValidationArtifacts } from "../src/lib/phase31LossDenominatorValidation.ts";

const sourcePath = process.argv.includes("--source")
  ? process.argv[process.argv.indexOf("--source") + 1]
  : "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json";

const report = writePhase31LossDenominatorValidationArtifacts(buildPhase31LossDenominatorValidationReport({ sourcePath }), {});

console.log(JSON.stringify({
  phase: report.phase,
  sourcePath,
  sourceCycleCount: report.sourceCycleCount,
  primaryReplayDenominatorObserved: report.primaryReplayDenominatorObserved,
  stressDenominatorObserved: report.stressProfitFactorIntegrity.denominatorObserved,
  stressOnly: report.stressOnly,
  verdict: report.verdict,
  noLiveExecution: report.noLiveExecution
}, null, 2));
