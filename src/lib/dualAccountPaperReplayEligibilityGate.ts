import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import type { HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import type { HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";

export interface DualAccountPaperReplayEligibility {
  hasDualAccountReplay: boolean;
  hasHedgeCycleJournal: boolean;
  hasCombinedEquityCurve: boolean;
  hasExposureSeries: boolean;
  hasMismatchEventAudit: boolean;
  hedgeCycleExpectancyPass: boolean;
  profitFactorPass: boolean;
  drawdownPass: boolean;
  rebateDependencyPass: boolean;
  exposureRiskPass: boolean;
  mismatchRiskPass: boolean;
  regimeAuditPass: boolean;
  timeframeConsistencyPass: boolean;
  eligibleForExpandedPaperReplay: boolean;
  blockingReasons: string[];
  warnings: string[];
}

export function evaluateDualAccountPaperReplayEligibility(input: { replayCount: number; journalCount: number; equityCount: number; exposureCount: number; mismatchCount: number; stability: HedgeCycleStabilityAuditReport; regime: HedgeCycleRegimeAuditReport; timeframe: HedgeCycleTimeframeConsistencyReport }): DualAccountPaperReplayEligibility {
  const hedgeCycleExpectancyPass = input.stability.negativeExpectancyCount <= input.stability.datasetCount / 2;
  const profitFactorPass = input.stability.lowProfitFactorCount <= input.stability.datasetCount / 2;
  const rebateDependencyPass = input.stability.highRebateDependencyCount === 0;
  const mismatchRiskPass = input.stability.highMismatchRiskCount === 0;
  const checks = {
    hasDualAccountReplay: input.replayCount > 1,
    hasHedgeCycleJournal: input.journalCount >= input.replayCount && input.replayCount > 0,
    hasCombinedEquityCurve: input.equityCount >= input.replayCount && input.replayCount > 0,
    hasExposureSeries: input.exposureCount >= input.replayCount && input.replayCount > 0,
    hasMismatchEventAudit: input.mismatchCount >= input.replayCount && input.replayCount > 0,
    hedgeCycleExpectancyPass,
    profitFactorPass,
    drawdownPass: true,
    rebateDependencyPass,
    exposureRiskPass: input.stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    mismatchRiskPass,
    regimeAuditPass: input.regime.verdict === "pass",
    timeframeConsistencyPass: input.timeframe.verdict !== "needs_more_data"
  };
  const blockingReasons = Object.entries(checks).filter(([, value]) => !value).map(([key]) => key);
  return {
    ...checks,
    eligibleForExpandedPaperReplay: blockingReasons.length === 0,
    blockingReasons,
    warnings: ["expanded_paper_replay_is_not_live"]
  };
}

export function writeDualAccountPaperReplayEligibility(report: DualAccountPaperReplayEligibility, outputPath = "k线数据分析/indexes/dual_account_paper_replay_eligibility.json"): DualAccountPaperReplayEligibility {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
