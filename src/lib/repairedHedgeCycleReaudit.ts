import { readFileSync } from "node:fs";
import { buildHedgeCycleStabilityAudit, writeHedgeCycleStabilityAudit, type HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import { buildHedgeCycleRegimeAudit, writeHedgeCycleRegimeAudit, type HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import { buildHedgeCycleTimeframeConsistency, writeHedgeCycleTimeframeConsistency, type HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";
import { calculateDualAccountRobustness, writeDualAccountRobustnessScore, type DualAccountRobustnessScore } from "./dualAccountRobustnessScore.ts";
import { evaluateDualAccountPaperReplayEligibility, writeDualAccountPaperReplayEligibility, type DualAccountPaperReplayEligibility } from "./dualAccountPaperReplayEligibilityGate.ts";
import { buildDualAccountReplayIndex, type DualAccountReplayIndex } from "./dualAccountReplayIndex.ts";
import { rankRepairedHedgeCandidate, writeRepairedHedgeCandidateRanking, type RepairedHedgeCandidateRankingReport } from "./repairedHedgeCandidateRanking.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { evaluateDualAccountPromotionGate, reevaluateDualAccountPromotion, type DualAccountPromotionReevaluation } from "./dualAccountPromotionGate.ts";

export interface RepairedHedgeCycleReauditResult {
  stability: HedgeCycleStabilityAuditReport;
  regime: HedgeCycleRegimeAuditReport;
  timeframe: HedgeCycleTimeframeConsistencyReport;
  robustness: DualAccountRobustnessScore;
  eligibility: DualAccountPaperReplayEligibility;
  ranking: RepairedHedgeCandidateRankingReport;
  promotion: DualAccountPromotionReevaluation;
}

export function runRepairedHedgeCycleReaudit(root = "k线数据分析/dual_account_replays_repaired"): RepairedHedgeCycleReauditResult {
  const stability = writeHedgeCycleStabilityAudit(
    buildHedgeCycleStabilityAudit(root),
    "k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json",
    "k线数据分析/dossiers/repaired_hedge_cycle_stability_audit.md"
  );
  const regime = writeHedgeCycleRegimeAudit(
    buildHedgeCycleRegimeAudit(stability),
    "k线数据分析/indexes/repaired_hedge_cycle_regime_audit.json",
    "k线数据分析/dossiers/repaired_hedge_cycle_regime_audit.md"
  );
  const timeframe = writeHedgeCycleTimeframeConsistency(
    buildHedgeCycleTimeframeConsistency(stability),
    "k线数据分析/indexes/repaired_hedge_cycle_timeframe_consistency.json",
    "k线数据分析/dossiers/repaired_hedge_cycle_timeframe_consistency.md"
  );
  const replayIndex = buildDualAccountReplayIndex(root);
  const robustness = writeDualAccountRobustnessScore(
    calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: replayIndex.replayCount > 0 }),
    "k线数据分析/indexes/repaired_dual_account_robustness_score.json"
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
    "k线数据分析/indexes/repaired_dual_account_paper_replay_eligibility.json"
  );
  const phase17 = JSON.parse(readFileSync("k线数据分析/indexes/hedge_cycle_stability_audit.json", "utf8")) as HedgeCycleStabilityAuditReport;
  const ranking = writeRepairedHedgeCandidateRanking(rankRepairedHedgeCandidate({ phase17, repaired: stability, candidateId: "combined_repair_v1" }));
  const decision = evaluateDualAccountPromotionGate({
    dualAccountAccountingPass: replayIndex.replayCount > 0,
    hedgeCyclePnlPass: robustness.verdict !== "needs_more_data",
    hedgeRatioControlPass: stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    netExposureControlPass: stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    legMismatchSimulationPass: robustness.verdict !== "reject",
    rebateDependencyPass: !robustness.reasons.includes("rebate_dependency_high"),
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
  mkdirSync(dirname("k线数据分析/indexes/repaired_dual_account_promotion.json"), { recursive: true });
  writeFileSync("k线数据分析/indexes/repaired_dual_account_promotion.json", `${JSON.stringify(promotion, null, 2)}\n`);
  return { stability, regime, timeframe, robustness, eligibility, ranking, promotion };
}
