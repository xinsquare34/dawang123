#!/usr/bin/env node
import { writePhase33CandidateLossDenominatorDiagnosticArtifacts } from "../src/lib/phase33CandidateLossDenominatorDiagnostic.ts";

const report = writePhase33CandidateLossDenominatorDiagnosticArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  candidateCount: report.candidateCount,
  acceptedCount: report.acceptedCount,
  candidateLossCount: report.candidateLossCount,
  acceptedLossCount: report.acceptedLossCount,
  candidateProfitFactorNet: report.candidateMetrics.hedgeCycleProfitFactorNet,
  acceptedProfitFactorNet: report.acceptedMetrics.hedgeCycleProfitFactorNet,
  gateInterpretation: report.gateInterpretation,
  verdict: report.verdict,
  noLiveExecution: report.noLiveExecution
}, null, 2));
