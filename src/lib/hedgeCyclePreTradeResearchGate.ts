export interface PreTradeGateDecision {
  regimeQualityPass: boolean;
  noRebateSurvivalPass: boolean;
  minimumEdgePass: boolean;
  failedBreakoutPass: boolean;
  mismatchRiskPass: boolean;
  exposureRiskPass: boolean;
  churnRiskPass: boolean;
  finalDecision: "allow" | "allow_small_size" | "observe_only" | "no_trade" | "blocked";
  reasons: string[];
}

export function evaluatePreTradeResearchGate(input: {
  regimeVerdict: "tradable_high_quality" | "tradable_small_size" | "observe_only" | "blocked";
  noRebateVerdict: "pass" | "pass_with_warning" | "rebate_dependent" | "blocked";
  minimumEdgeVerdict: "pass" | "small_size_only" | "observe_only" | "blocked";
  failedBreakoutVerdict: "pass" | "wait_retest" | "no_trade" | "blocked";
  mismatchRisk: "low" | "medium" | "high";
  netExposurePct: number;
  churnRiskVerdict: "pass" | "warning" | "reject";
}): PreTradeGateDecision {
  const regimeQualityPass = input.regimeVerdict === "tradable_high_quality" || input.regimeVerdict === "tradable_small_size";
  const noRebateSurvivalPass = input.noRebateVerdict === "pass" || input.noRebateVerdict === "pass_with_warning";
  const minimumEdgePass = input.minimumEdgeVerdict === "pass" || input.minimumEdgeVerdict === "small_size_only";
  const failedBreakoutPass = input.failedBreakoutVerdict === "pass";
  const mismatchRiskPass = input.mismatchRisk !== "high";
  const exposureRiskPass = input.netExposurePct <= 0.2;
  const churnRiskPass = input.churnRiskVerdict !== "reject";
  const reasons = [
    ...(regimeQualityPass ? [] : ["regime_quality_not_passed"]),
    ...(noRebateSurvivalPass ? [] : ["no_rebate_survival_not_passed"]),
    ...(minimumEdgePass ? [] : ["minimum_edge_not_passed"]),
    ...(failedBreakoutPass ? [] : ["failed_breakout_not_passed"]),
    ...(mismatchRiskPass ? [] : ["mismatch_risk_high"]),
    ...(exposureRiskPass ? [] : ["net_exposure_too_high"]),
    ...(churnRiskPass ? [] : ["churn_risk_reject"])
  ];
  const hardBlock = input.regimeVerdict === "blocked" || input.noRebateVerdict === "blocked" || input.minimumEdgeVerdict === "blocked" || input.failedBreakoutVerdict === "blocked" || !mismatchRiskPass || !exposureRiskPass || input.churnRiskVerdict === "reject";
  const finalDecision: PreTradeGateDecision["finalDecision"] =
    hardBlock ? "blocked"
      : reasons.length > 0 ? (input.failedBreakoutVerdict === "wait_retest" || input.regimeVerdict === "observe_only" || input.minimumEdgeVerdict === "observe_only" ? "observe_only" : "no_trade")
        : input.regimeVerdict === "tradable_small_size" || input.noRebateVerdict === "pass_with_warning" || input.minimumEdgeVerdict === "small_size_only" || input.churnRiskVerdict === "warning" ? "allow_small_size"
          : "allow";
  return { regimeQualityPass, noRebateSurvivalPass, minimumEdgePass, failedBreakoutPass, mismatchRiskPass, exposureRiskPass, churnRiskPass, finalDecision, reasons };
}
