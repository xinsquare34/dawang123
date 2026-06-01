#!/usr/bin/env node
import { writePhase32ExpandedOosPrimaryReplayArtifacts } from "../src/lib/phase32ExpandedOosPrimaryReplay.ts";

const report = writePhase32ExpandedOosPrimaryReplayArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  months: report.expandedMonths,
  btc15mRows: report.datasetRows.btc15m,
  eth15mRows: report.datasetRows.eth15m,
  cycleCount: report.cycleCount,
  winningCycleCount: report.winningCycleCount,
  losingCycleCount: report.losingCycleCount,
  denominatorObserved: report.profitFactorIntegrity.denominatorObserved,
  profitFactorNet: report.profitFactorIntegrity.profitFactorNet,
  verdict: report.verdict,
  warnings: report.warnings,
  noLiveExecution: report.noLiveExecution
}, null, 2));
