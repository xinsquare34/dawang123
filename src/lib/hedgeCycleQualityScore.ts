export interface HedgeCycleQualityScore {
  regimeScore: number;
  noRebateScore: number;
  edgeToCostScore: number;
  breakoutSafetyScore: number;
  mismatchRiskScore: number;
  exposureRiskScore: number;
  churnRiskScore: number;
  totalScore: number;
  verdict: "high_quality" | "small_size_only" | "observe_only" | "blocked";
  reasons: string[];
}

export function scoreHedgeCycleQuality(input: {
  regimeScore: number;
  noRebatePass: boolean;
  noRebateWarning?: boolean;
  edgeToCostRatio: number;
  failedBreakoutBlocked: boolean;
  mismatchRisk: "low" | "medium" | "high";
  netExposurePct: number;
  churnRiskLevel: "low" | "medium" | "high" | "extreme";
}): HedgeCycleQualityScore {
  const regimeScore = Math.max(0, Math.min(100, input.regimeScore));
  const noRebateScore = input.noRebatePass ? 100 : input.noRebateWarning ? 60 : 0;
  const edgeToCostScore = Math.max(0, Math.min(100, input.edgeToCostRatio * 35));
  const breakoutSafetyScore = input.failedBreakoutBlocked ? 0 : 100;
  const mismatchRiskScore = input.mismatchRisk === "low" ? 100 : input.mismatchRisk === "medium" ? 55 : 0;
  const exposureRiskScore = input.netExposurePct <= 0.1 ? 100 : input.netExposurePct <= 0.2 ? 70 : 0;
  const churnRiskScore = input.churnRiskLevel === "low" ? 100 : input.churnRiskLevel === "medium" ? 65 : input.churnRiskLevel === "high" ? 25 : 0;
  const totalScore = Math.round(regimeScore * 0.18 + noRebateScore * 0.22 + edgeToCostScore * 0.2 + breakoutSafetyScore * 0.16 + mismatchRiskScore * 0.1 + exposureRiskScore * 0.08 + churnRiskScore * 0.06);
  const reasons = [
    ...(input.failedBreakoutBlocked ? ["failed_breakout_blocked"] : []),
    ...(input.noRebatePass ? [] : ["no_rebate_survival_not_passed"]),
    ...(input.mismatchRisk === "high" ? ["mismatch_risk_high"] : []),
    ...(input.churnRiskLevel === "high" || input.churnRiskLevel === "extreme" ? ["churn_risk_high"] : [])
  ];
  const verdict: HedgeCycleQualityScore["verdict"] =
    reasons.includes("failed_breakout_blocked") || reasons.includes("mismatch_risk_high") || input.churnRiskLevel === "extreme" ? "blocked"
      : totalScore >= 76 ? "high_quality"
        : totalScore >= 62 ? "small_size_only"
          : totalScore >= 48 ? "observe_only"
            : "blocked";
  return { regimeScore, noRebateScore, edgeToCostScore, breakoutSafetyScore, mismatchRiskScore, exposureRiskScore, churnRiskScore, totalScore, verdict, reasons };
}
