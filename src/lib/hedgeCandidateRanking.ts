import type { HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";

export interface HedgeCandidateScore {
  hedgeCycleNetExpectancyScore: number;
  hedgeCycleProfitFactorScore: number;
  combinedDrawdownScore: number;
  hedgeRatioStabilityScore: number;
  netExposureControlScore: number;
  legMismatchRiskScore: number;
  rebateDependencyScore: number;
  executionMismatchCostScore: number;
  costDragScore: number;
  cycleWinRateScore: number;
  failureMemoryPenalty: number;
  totalScore: number;
}

export type HedgeCandidateVerdict = "reject" | "needs_more_data" | "research_only" | "observe_only" | "dual_account_paper_replay_candidate" | "human_review_required";

export interface HedgeCandidate {
  candidateId: string;
  hedgeCycleIds: string[];
  datasetVersionIds: string[];
  score: HedgeCandidateScore;
  verdict: HedgeCandidateVerdict;
  downgradeReasons: string[];
  primaryMetric: "hedge_cycle";
}

export function computeHedgeCandidateScore(input: {
  metrics: HedgeCycleMetrics | null;
  combinedDrawdown: number;
  hedgeRatioDeviation: number;
  netExposurePct: number;
  legMismatchRisk: "low" | "medium" | "high";
  rebateDependencyPct: number;
  executionMismatchCostPct: number;
  costDragPct: number;
  failureCount: number;
}): HedgeCandidateScore {
  const hedgeCycleNetExpectancyScore = Math.max(0, Math.min(100, 50 + (input.metrics?.hedgeCycleExpectancyNet ?? -50)));
  const hedgeCycleProfitFactorScore = Math.max(0, Math.min(100, ((input.metrics?.hedgeCycleProfitFactorNet ?? 0) / 2) * 100));
  const combinedDrawdownScore = Math.max(0, 100 - input.combinedDrawdown);
  const hedgeRatioStabilityScore = Math.max(0, 100 - input.hedgeRatioDeviation * 100);
  const netExposureControlScore = Math.max(0, 100 - input.netExposurePct * 200);
  const legMismatchRiskScore = input.legMismatchRisk === "low" ? 100 : input.legMismatchRisk === "medium" ? 55 : 0;
  const rebateDependencyScore = Math.max(0, 100 - input.rebateDependencyPct * 100);
  const executionMismatchCostScore = Math.max(0, 100 - input.executionMismatchCostPct * 200);
  const costDragScore = Math.max(0, 100 - input.costDragPct * 100);
  const cycleWinRateScore = (input.metrics?.hedgeCycleWinRate ?? 0) * 100;
  const failureMemoryPenalty = Math.min(40, input.failureCount * 8);
  const totalScore = Math.max(0, Math.min(100, Math.round(
    hedgeCycleNetExpectancyScore * 0.16
    + hedgeCycleProfitFactorScore * 0.12
    + combinedDrawdownScore * 0.1
    + hedgeRatioStabilityScore * 0.1
    + netExposureControlScore * 0.1
    + legMismatchRiskScore * 0.12
    + rebateDependencyScore * 0.1
    + executionMismatchCostScore * 0.08
    + costDragScore * 0.07
    + cycleWinRateScore * 0.05
    - failureMemoryPenalty
  )));
  return { hedgeCycleNetExpectancyScore, hedgeCycleProfitFactorScore, combinedDrawdownScore, hedgeRatioStabilityScore, netExposureControlScore, legMismatchRiskScore, rebateDependencyScore, executionMismatchCostScore, costDragScore, cycleWinRateScore, failureMemoryPenalty, totalScore };
}

export function createHedgeCandidate(input: {
  candidateId: string;
  hedgeCycleIds: string[];
  datasetVersionIds: string[];
  scoreInput: Parameters<typeof computeHedgeCandidateScore>[0];
  dualAccountReplayPresent: boolean;
  humanReviewPresent?: boolean;
}): HedgeCandidate {
  const score = computeHedgeCandidateScore(input.scoreInput);
  const downgradeReasons = [
    ...(input.hedgeCycleIds.length === 0 || !input.scoreInput.metrics ? ["missing_hedge_cycle_metrics"] : []),
    ...(input.datasetVersionIds.length < 2 ? ["single_dataset_not_robust"] : []),
    ...(input.scoreInput.rebateDependencyPct > 0.5 ? ["rebate_dependency_high"] : []),
    ...(input.scoreInput.legMismatchRisk === "high" ? ["leg_mismatch_blocked"] : []),
    ...(input.scoreInput.netExposurePct > 0.35 ? ["net_exposure_blocked"] : []),
    ...(input.dualAccountReplayPresent ? [] : ["dual_account_replay_missing"]),
    ...(input.humanReviewPresent ? [] : ["human_review_missing"])
  ];
  const verdict: HedgeCandidateVerdict =
    downgradeReasons.includes("missing_hedge_cycle_metrics") || downgradeReasons.includes("leg_mismatch_blocked") || downgradeReasons.includes("net_exposure_blocked") ? "reject"
      : downgradeReasons.includes("rebate_dependency_high") ? "research_only"
        : !input.dualAccountReplayPresent ? "observe_only"
          : input.datasetVersionIds.length < 2 ? "needs_more_data"
            : !input.humanReviewPresent && score.totalScore >= 85 ? "human_review_required"
              : score.totalScore >= 75 ? "dual_account_paper_replay_candidate"
                : score.totalScore >= 55 ? "observe_only"
                  : "research_only";
  return { candidateId: input.candidateId, hedgeCycleIds: input.hedgeCycleIds, datasetVersionIds: input.datasetVersionIds, score, verdict, downgradeReasons, primaryMetric: "hedge_cycle" };
}

export function rankHedgeCandidates(candidates: HedgeCandidate[]): HedgeCandidate[] {
  const order: Record<HedgeCandidateVerdict, number> = { human_review_required: 6, dual_account_paper_replay_candidate: 5, observe_only: 4, research_only: 3, needs_more_data: 2, reject: 1 };
  return [...candidates].sort((a, b) => order[b.verdict] - order[a.verdict] || b.score.totalScore - a.score.totalScore);
}

export function summarizeHedgeCandidateRanking(candidates: HedgeCandidate[]): { total: number; rejected: number; paperReplayCandidates: number; staleSingleLegPrimaryBlocked: true; rebateDependent: number; mismatchBlocked: number } {
  return {
    total: candidates.length,
    rejected: candidates.filter((candidate) => candidate.verdict === "reject").length,
    paperReplayCandidates: candidates.filter((candidate) => candidate.verdict === "dual_account_paper_replay_candidate").length,
    staleSingleLegPrimaryBlocked: true,
    rebateDependent: candidates.filter((candidate) => candidate.downgradeReasons.includes("rebate_dependency_high")).length,
    mismatchBlocked: candidates.filter((candidate) => candidate.downgradeReasons.includes("leg_mismatch_blocked")).length
  };
}

export interface HedgeCandidateRerankingReport {
  generatedAt: string;
  candidateCount: number;
  topCandidate: HedgeCandidate | null;
  candidates: HedgeCandidate[];
  staleLegacyMetricsChecked: true;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
}

export function rerankHedgeCandidatesFromReplay(candidates: HedgeCandidate[], staleLegacyMetricsPresent: boolean): HedgeCandidateRerankingReport {
  const ranked = rankHedgeCandidates(candidates);
  const warnings = [
    ...(staleLegacyMetricsPresent ? [] : ["stale_legacy_metrics_missing"]),
    ...(ranked.some((candidate) => candidate.primaryMetric !== "hedge_cycle") ? ["non_hedge_cycle_primary_metric"] : []),
    ...(ranked.some((candidate) => candidate.downgradeReasons.includes("human_review_missing")) ? ["human_review_missing"] : [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    candidateCount: ranked.length,
    topCandidate: ranked[0] ?? null,
    candidates: ranked,
    staleLegacyMetricsChecked: true,
    verdict: warnings.includes("non_hedge_cycle_primary_metric") ? "blocked" : warnings.length > 0 ? "warning" : "pass",
    warnings
  };
}
