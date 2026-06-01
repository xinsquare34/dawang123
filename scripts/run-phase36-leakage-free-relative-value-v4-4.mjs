import { writePhase36LeakageFreeRelativeValueV44Artifacts } from "../src/lib/phase36LeakageFreeRelativeValueV44.ts";

const report = writePhase36LeakageFreeRelativeValueV44Artifacts();

console.log(JSON.stringify({
  phase: report.phase,
  strategyVersion: report.strategyVersion,
  candidateCount: report.candidateCount,
  selectedCycleCount: report.selectedCycleCount,
  selectedLossCount: report.selectedLossCount,
  expectancyNet: report.metrics.hedgeCycleExpectancyNet,
  profitFactorNet: report.metrics.hedgeCycleProfitFactorNet,
  netWithoutRebate: report.selectedCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0),
  rebateDependency: report.rebateAudit.dependencyLevel,
  churnRisk: report.churnRisk.churnRiskLevel,
  verdict: report.verdict,
  maxAllowedStage: report.promotion.maxAllowedStage,
  apiAllowed: report.promotion.apiAllowed,
  testnetAllowed: report.promotion.testnetAllowed,
  liveAllowed: report.promotion.liveAllowed,
  noLiveExecution: report.noLiveExecution
}, null, 2));
