import { writePhase37LeakageFreePolicyGridArtifacts } from "../src/lib/phase37LeakageFreePolicyGrid.ts";

const report = writePhase37LeakageFreePolicyGridArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  candidateCount: report.candidateCount,
  bestPolicyId: report.bestNonRebateDependentPolicy?.policyId ?? null,
  bestCycleCount: report.bestNonRebateDependentPolicy?.cycleCount ?? 0,
  bestLossCount: report.bestNonRebateDependentPolicy?.lossCount ?? 0,
  bestProfitFactorNet: report.bestNonRebateDependentPolicy?.profitFactorNet ?? null,
  bestNetWithoutRebate: report.bestNonRebateDependentPolicy?.netWithoutRebate ?? null,
  bestRebateContributionPct: report.bestNonRebateDependentPolicy?.rebateContributionPct ?? null,
  conclusion: report.conclusion,
  verdict: report.verdict,
  noLiveExecution: report.noLiveExecution
}, null, 2));
