import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildHedgeCycleStabilityAudit, writeHedgeCycleStabilityAudit, type HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import { buildHedgeCycleRegimeAudit, writeHedgeCycleRegimeAudit, type HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import { buildHedgeCycleTimeframeConsistency, writeHedgeCycleTimeframeConsistency, type HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";
import { calculateDualAccountRobustness, writeDualAccountRobustnessScore, type DualAccountRobustnessScore } from "./dualAccountRobustnessScore.ts";
import { evaluateDualAccountPaperReplayEligibility, writeDualAccountPaperReplayEligibility, type DualAccountPaperReplayEligibility } from "./dualAccountPaperReplayEligibilityGate.ts";
import { buildDualAccountReplayIndex } from "./dualAccountReplayIndex.ts";
import { evaluateDualAccountPromotionGate, reevaluateDualAccountPromotion, type DualAccountPromotionReevaluation } from "./dualAccountPromotionGate.ts";

export interface V3HedgeCycleReauditResult {
  stability: HedgeCycleStabilityAuditReport;
  regime: HedgeCycleRegimeAuditReport;
  timeframe: HedgeCycleTimeframeConsistencyReport;
  robustness: DualAccountRobustnessScore;
  eligibility: DualAccountPaperReplayEligibility;
  promotion: DualAccountPromotionReevaluation;
  ranking: {
    generatedAt: string;
    primaryMetric: "hedge_cycle";
    candidateId: string;
    totalScore: number;
    verdict: string;
    downgradeReasons: string[];
  };
}

export function runV3HedgeCycleReaudit(root = "k线数据分析/dual_account_replays_v3"): V3HedgeCycleReauditResult {
  const stability = writeHedgeCycleStabilityAudit(
    buildHedgeCycleStabilityAudit(root),
    "k线数据分析/indexes/v3_hedge_cycle_stability_audit.json",
    "k线数据分析/dossiers/v3_hedge_cycle_stability_audit.md"
  );
  const regime = writeHedgeCycleRegimeAudit(
    buildHedgeCycleRegimeAudit(stability),
    "k线数据分析/indexes/v3_hedge_cycle_regime_audit.json",
    "k线数据分析/dossiers/v3_hedge_cycle_regime_audit.md"
  );
  const timeframe = writeHedgeCycleTimeframeConsistency(
    buildHedgeCycleTimeframeConsistency(stability),
    "k线数据分析/indexes/v3_hedge_cycle_timeframe_consistency.json",
    "k线数据分析/dossiers/v3_hedge_cycle_timeframe_consistency.md"
  );
  const replayIndex = buildDualAccountReplayIndex(root);
  const robustness = writeDualAccountRobustnessScore(
    calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: replayIndex.replayCount > 0 }),
    "k线数据分析/indexes/v3_dual_account_robustness_score.json"
  );
  const eligibility = writeDualAccountPaperReplayEligibility(
    evaluateDualAccountPaperReplayEligibility({
      replayCount: replayIndex.replayCount,
      journalCount: replayIndex.hedgeCycleJournalCount,
      equityCount: replayIndex.equityCurveCount,
      exposureCount: replayIndex.exposureSeriesCount,
      mismatchCount: replayIndex.mismatchEventCount,
      stability,
      regime,
      timeframe
    }),
    "k线数据分析/indexes/v3_dual_account_paper_replay_eligibility.json"
  );
  const decision = evaluateDualAccountPromotionGate({
    dualAccountAccountingPass: replayIndex.replayCount > 0,
    hedgeCyclePnlPass: stability.negativeExpectancyCount <= stability.datasetCount / 2,
    hedgeRatioControlPass: stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    netExposureControlPass: stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    legMismatchSimulationPass: stability.highMismatchRiskCount === 0,
    rebateDependencyPass: stability.highRebateDependencyCount === 0,
    dualAccountPaperReplayPass: eligibility.hasDualAccountReplay,
    humanReviewPass: false
  });
  const promotion = reevaluateDualAccountPromotion({
    replayEvidencePresent: replayIndex.replayCount > 0,
    robustnessVerdict: robustness.verdict,
    eligibilityPass: eligibility.eligibleForExpandedPaperReplay,
    rankingPrimaryMetric: "hedge_cycle",
    decision
  });
  const ranking = {
    generatedAt: new Date().toISOString(),
    primaryMetric: "hedge_cycle" as const,
    candidateId: "combined_strict_v3",
    totalScore: robustness.totalScore,
    verdict: robustness.verdict,
    downgradeReasons: [...stability.reasons, ...promotion.reasons]
  };
  mkdirSync(dirname("k线数据分析/indexes/v3_dual_account_promotion.json"), { recursive: true });
  writeFileSync("k线数据分析/indexes/v3_dual_account_promotion.json", `${JSON.stringify(promotion, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/v3_hedge_candidate_ranking.json", `${JSON.stringify(ranking, null, 2)}\n`);
  return { stability, regime, timeframe, robustness, eligibility, promotion, ranking };
}

export function comparePhase17Phase18Phase19(): { phase17Verdict: string; phase18Verdict: string; phase19Verdict: string; phase19Score: number } {
  const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as { verdict?: string; totalScore?: number };
  return {
    phase17Verdict: read("k线数据分析/indexes/dual_account_robustness_score.json").verdict ?? "unknown",
    phase18Verdict: read("k线数据分析/indexes/repaired_dual_account_robustness_score.json").verdict ?? "unknown",
    phase19Verdict: read("k线数据分析/indexes/v3_dual_account_robustness_score.json").verdict ?? "unknown",
    phase19Score: read("k线数据分析/indexes/v3_dual_account_robustness_score.json").totalScore ?? 0
  };
}
