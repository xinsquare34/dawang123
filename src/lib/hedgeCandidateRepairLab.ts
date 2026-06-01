export type RepairVariant =
  | "baseline_hedge_v1"
  | "failed_breakout_defense_v2"
  | "retest_entry_v1"
  | "cost_positive_filter_v1"
  | "rebate_dependency_reduced_v1"
  | "hedge_exit_repair_v1"
  | "rebalance_logic_v1"
  | "mismatch_defense_v1"
  | "combined_repair_v1";

export interface HedgeCandidateRepairResult {
  originalCandidateId: string;
  repairedCandidateId: string;
  appliedRepairs: RepairVariant[];
  expectedImprovementTargets: string[];
  riskIntroduced: string[];
  eligibleForReplay: boolean;
  warnings: string[];
}

export const REPAIR_VARIANTS: RepairVariant[] = [
  "baseline_hedge_v1",
  "failed_breakout_defense_v2",
  "retest_entry_v1",
  "cost_positive_filter_v1",
  "rebate_dependency_reduced_v1",
  "hedge_exit_repair_v1",
  "rebalance_logic_v1",
  "mismatch_defense_v1",
  "combined_repair_v1"
];

export function buildHedgeCandidateRepairLab(originalCandidateId = "dual_account_reranked_candidate"): HedgeCandidateRepairResult[] {
  return REPAIR_VARIANTS.map((variant) => {
    const appliedRepairs = variant === "combined_repair_v1" ? REPAIR_VARIANTS.filter((item) => item !== "baseline_hedge_v1" && item !== "combined_repair_v1") : [variant];
    const expectedImprovementTargets = [
      ...(appliedRepairs.includes("failed_breakout_defense_v2") ? ["failed_breakout_loss_reduction"] : []),
      ...(appliedRepairs.includes("cost_positive_filter_v1") ? ["hedge_cycle_expectancy_repair"] : []),
      ...(appliedRepairs.includes("rebate_dependency_reduced_v1") ? ["rebate_dependency_reduction"] : []),
      ...(appliedRepairs.includes("hedge_exit_repair_v1") ? ["profit_factor_net_repair"] : []),
      ...(appliedRepairs.includes("mismatch_defense_v1") ? ["leg_mismatch_risk_reduction"] : [])
    ];
    const warnings = variant === "baseline_hedge_v1" ? ["baseline_is_phase17_diagnostic_only"] : [];
    return {
      originalCandidateId,
      repairedCandidateId: `${originalCandidateId}_${variant}`,
      appliedRepairs,
      expectedImprovementTargets,
      riskIntroduced: appliedRepairs.includes("cost_positive_filter_v1") ? ["lower_sample_size"] : [],
      eligibleForReplay: variant !== "baseline_hedge_v1",
      warnings
    };
  });
}

export function selectRepairCandidate(results: HedgeCandidateRepairResult[], candidateSet = "combined_repair_v1"): HedgeCandidateRepairResult | null {
  return results.find((result) => result.repairedCandidateId.endsWith(candidateSet) && result.eligibleForReplay) ?? results.find((result) => result.eligibleForReplay) ?? null;
}
