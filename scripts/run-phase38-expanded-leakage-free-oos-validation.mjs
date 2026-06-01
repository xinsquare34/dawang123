import { writePhase38ExpandedLeakageFreeOosValidationArtifacts } from "../src/lib/phase38ExpandedLeakageFreeOosValidation.ts";

const report = writePhase38ExpandedLeakageFreeOosValidationArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  policyId: report.policy.policyId,
  candidateCount: report.candidateCount,
  selectedCycleCount: report.selectedCycleCount,
  selectedLossCount: report.selectedLossCount,
  selectedMonthCount: report.selectedMonthCount,
  observedMonths: report.observedMonths.length,
  profitFactorNet: report.aggregate.profitFactorNet,
  expectancyNet: report.aggregate.expectancyNet,
  netWithoutRebate: report.aggregate.netWithoutRebate,
  rebateContributionPct: report.aggregate.rebateContributionPct,
  conclusion: report.conclusion,
  verdict: report.verdict,
  apiAllowed: report.promotion.apiAllowed,
  testnetAllowed: report.promotion.testnetAllowed,
  liveAllowed: report.promotion.liveAllowed,
  noLiveExecution: report.noLiveExecution
}, null, 2));
