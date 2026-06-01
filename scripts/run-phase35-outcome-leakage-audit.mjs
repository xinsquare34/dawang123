import { writePhase35OutcomeLeakageAuditArtifacts } from "../src/lib/phase35OutcomeLeakageAudit.ts";

const report = writePhase35OutcomeLeakageAuditArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  outcomeLeakageDetected: report.outcomeLeakageDetected,
  legacyCycles: report.legacyOutcomeFiltered.cycleCount,
  leakageFreeCycles: report.leakageFreePreTrade.cycleCount,
  leakageFreeLosses: report.leakageFreePreTrade.losingCycleCount,
  leakageFreeProfitFactorNet: report.leakageFreePreTrade.profitFactorNet,
  correctedInterpretation: report.correctedInterpretation,
  maxAllowedStage: report.correctedPromotion.maxAllowedStage,
  apiAllowed: report.correctedPromotion.apiAllowed,
  testnetAllowed: report.correctedPromotion.testnetAllowed,
  liveAllowed: report.correctedPromotion.liveAllowed,
  noLiveExecution: report.noLiveExecution
}, null, 2));
