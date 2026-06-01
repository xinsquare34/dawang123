import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import type { HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import type { HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";

export interface DualAccountRobustnessScore {
  hedgeCycleNetExpectancyScore: number;
  hedgeCycleProfitFactorScore: number;
  combinedDrawdownScore: number;
  hedgeRatioStabilityScore: number;
  netExposureControlScore: number;
  legMismatchRiskScore: number;
  rebateDependencyScore: number;
  timeframeConsistencyScore: number;
  regimeResilienceScore: number;
  totalScore: number;
  verdict: "reject" | "needs_more_data" | "research_only" | "observe_only" | "dual_account_paper_replay_candidate" | "human_review_required";
  reasons: string[];
}

export function calculateDualAccountRobustness(input: { stability: HedgeCycleStabilityAuditReport; regime: HedgeCycleRegimeAuditReport; timeframe: HedgeCycleTimeframeConsistencyReport; hasDualReplay: boolean }): DualAccountRobustnessScore {
  const positive = input.stability.datasets.filter((dataset) => dataset.hedgeCycleNetExpectancy > 0).length;
  const avgProfitFactor = input.stability.datasets.length === 0 ? 0 : input.stability.datasets.reduce((sum, dataset) => sum + (dataset.hedgeCycleProfitFactorNet ?? 0), 0) / input.stability.datasets.length;
  const highMismatch = input.stability.highMismatchRiskCount > 0;
  const highRebate = input.stability.highRebateDependencyCount > 0;
  const hedgeCycleNetExpectancyScore = input.stability.datasets.length === 0 ? 0 : positive / input.stability.datasets.length * 100;
  const hedgeCycleProfitFactorScore = Math.min(100, avgProfitFactor * 50);
  const combinedDrawdownScore = Math.max(0, 100 - Math.max(0, ...input.stability.datasets.map((dataset) => dataset.combinedDrawdown)) / 1000);
  const hedgeRatioStabilityScore = input.stability.datasets.some((dataset) => dataset.exposureVerdict === "blocked") ? 0 : 80;
  const netExposureControlScore = hedgeRatioStabilityScore;
  const legMismatchRiskScore = highMismatch ? 0 : 75;
  const rebateDependencyScore = highRebate ? 20 : 80;
  const timeframeConsistencyScore = input.timeframe.consistencyScore;
  const regimeResilienceScore = input.regime.verdict === "pass" ? 90 : input.regime.verdict === "observe_only" ? 60 : 20;
  const totalScore = Math.round((hedgeCycleNetExpectancyScore + hedgeCycleProfitFactorScore + combinedDrawdownScore + hedgeRatioStabilityScore + netExposureControlScore + legMismatchRiskScore + rebateDependencyScore + timeframeConsistencyScore + regimeResilienceScore) / 9);
  const reasons = [
    ...(input.hasDualReplay ? [] : ["no_dual_account_replay"]),
    ...(input.stability.datasetCount < 4 ? ["insufficient_dual_dataset_coverage"] : []),
    ...(highRebate ? ["rebate_dependency_high"] : []),
    ...(highMismatch ? ["leg_mismatch_risk_high"] : []),
    ...(input.regime.verdict !== "pass" ? ["regime_audit_not_passed"] : [])
  ];
  const verdict: DualAccountRobustnessScore["verdict"] = !input.hasDualReplay ? "needs_more_data"
    : highMismatch ? "reject"
      : highRebate ? "research_only"
        : input.regime.verdict !== "pass" ? "research_only"
          : totalScore >= 85 ? "human_review_required"
            : totalScore >= 75 ? "dual_account_paper_replay_candidate"
              : totalScore >= 60 ? "observe_only"
                : "research_only";
  return { hedgeCycleNetExpectancyScore, hedgeCycleProfitFactorScore, combinedDrawdownScore, hedgeRatioStabilityScore, netExposureControlScore, legMismatchRiskScore, rebateDependencyScore, timeframeConsistencyScore, regimeResilienceScore, totalScore, verdict, reasons };
}

export function writeDualAccountRobustnessScore(score: DualAccountRobustnessScore, outputPath = "k线数据分析/indexes/dual_account_robustness_score.json"): DualAccountRobustnessScore {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(score, null, 2)}\n`);
  return score;
}
