#!/usr/bin/env node
import { writePhase27ExpandedPaperReplayArtifacts } from "../src/lib/phase27ExpandedPaperReplay.ts";

const report = writePhase27ExpandedPaperReplayArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  sourceStrategyVersion: report.sourceStrategyVersion,
  cycleCount: report.hedgeCycleJournal.cycleCount,
  stability: report.expandedAudits.stability,
  regime: report.expandedAudits.regime,
  timeframe: report.expandedAudits.timeframe,
  robustness: report.expandedAudits.robustness,
  eligibility: report.expandedAudits.eligibility,
  allowPhase28: report.allowPhase28,
  reportPath: "k线数据分析/indexes/phase27_expanded_paper_replay.json",
  dossierPath: "k线数据分析/dossiers/phase27_expanded_dual_account_paper_replay.md",
  noLiveExecution: report.noLiveExecution
}, null, 2));
