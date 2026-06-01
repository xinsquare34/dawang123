import type { CrossDatasetStabilityReport } from "./crossDatasetStability.ts";
import type { CrossRegimePerformanceReport } from "./crossRegimeAudit.ts";
import type { MultiTimeframeConsistencyReport } from "./multiTimeframeConsistency.ts";
import type { SafetyStatus } from "./types.ts";

export interface StrategyRobustnessScore {
  dataCoverageScore: number;
  crossDatasetScore: number;
  crossRegimeScore: number;
  multiTimeframeScore: number;
  costRobustnessScore: number;
  rebateIndependenceScore: number;
  drawdownControlScore: number;
  reproducibilityScore: number;
  safetyScore: number;
  totalScore: number;
  verdict: "reject" | "needs_more_data" | "research_only" | "paper_candidate" | "manual_review_candidate";
  reasons: string[];
}

export function calculateStrategyRobustnessScore(input: {
  realOfflineDatasetCount: number;
  syntheticOnly: boolean;
  crossDataset?: CrossDatasetStabilityReport;
  crossRegime?: CrossRegimePerformanceReport;
  multiTimeframe?: MultiTimeframeConsistencyReport;
  costFragile?: boolean;
  rebateDependencyHigh?: boolean;
  maxDrawdown?: number;
  reproducible?: boolean;
  safety: SafetyStatus;
}): StrategyRobustnessScore {
  const reasons: string[] = [];
  if (input.safety.blocked) reasons.push("safety_not_pass");
  if (input.syntheticOnly) reasons.push("synthetic_only_cap");
  if (input.realOfflineDatasetCount === 0) reasons.push("no_real_offline_data");
  if (input.rebateDependencyHigh) reasons.push("rebate_dependency_high");
  if (input.costFragile) reasons.push("cost_fragile");
  const dataCoverageScore = Math.min(100, input.realOfflineDatasetCount * 25);
  const crossDatasetScore = input.crossDataset ? input.crossDataset.stabilityScore : 0;
  const crossRegimeScore = input.crossRegime ? (input.crossRegime.verdict === "pass" ? 100 : input.crossRegime.verdict === "observe_only" ? 60 : input.crossRegime.verdict === "needs_more_data" ? 35 : 0) : 0;
  const multiTimeframeScore = input.multiTimeframe?.consistencyScore ?? 0;
  const costRobustnessScore = input.costFragile ? 20 : 80;
  const rebateIndependenceScore = input.rebateDependencyHigh ? 0 : 90;
  const drawdownControlScore = input.maxDrawdown === undefined ? 50 : input.maxDrawdown <= 0.2 ? 90 : 30;
  const reproducibilityScore = input.reproducible ? 90 : 40;
  const safetyScore = input.safety.blocked ? 0 : 100;
  const totalScore = Math.round((dataCoverageScore + crossDatasetScore + crossRegimeScore + multiTimeframeScore + costRobustnessScore + rebateIndependenceScore + drawdownControlScore + reproducibilityScore + safetyScore) / 9);
  const verdict =
    input.safety.blocked || input.rebateDependencyHigh ? "reject"
      : input.realOfflineDatasetCount === 0 ? "needs_more_data"
        : input.syntheticOnly ? "research_only"
          : input.costFragile ? "research_only"
            : totalScore >= 85 ? "manual_review_candidate"
              : totalScore >= 75 ? "paper_candidate"
                : totalScore >= 55 ? "research_only"
                  : "needs_more_data";
  return {
    dataCoverageScore,
    crossDatasetScore,
    crossRegimeScore,
    multiTimeframeScore,
    costRobustnessScore,
    rebateIndependenceScore,
    drawdownControlScore,
    reproducibilityScore,
    safetyScore,
    totalScore,
    verdict,
    reasons
  };
}
