import { writePhase34BorderlineAcceptedCycleProbeArtifacts } from "../src/lib/phase34BorderlineAcceptedCycleProbe.ts";

const report = writePhase34BorderlineAcceptedCycleProbeArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  candidateCount: report.candidateCount,
  baselineAcceptedCount: report.baselineAcceptedCount,
  firstLossDenominatorPolicyId: report.firstLossDenominatorPolicyId,
  structuralFinding: report.structuralFinding,
  verdict: report.verdict,
  noLiveExecution: report.noLiveExecution
}, null, 2));
