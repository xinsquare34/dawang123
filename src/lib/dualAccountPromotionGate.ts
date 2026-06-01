export interface DualAccountPromotionDecision {
  dualAccountAccountingPass: boolean;
  hedgeCyclePnlPass: boolean;
  hedgeRatioControlPass: boolean;
  netExposureControlPass: boolean;
  legMismatchSimulationPass: boolean;
  rebateDependencyPass: boolean;
  dualAccountPaperReplayPass: boolean;
  humanReviewPass: boolean;
  maxAllowedStage: "research_only" | "observe_only" | "dual_account_paper_replay_candidate" | "manual_review_required";
  blockedReasons: string[];
  warnings: string[];
  liveAllowed: false;
}

export function evaluateDualAccountPromotionGate(input: Omit<DualAccountPromotionDecision, "maxAllowedStage" | "blockedReasons" | "warnings" | "liveAllowed">): DualAccountPromotionDecision {
  const blockedReasons = [
    ...(input.dualAccountAccountingPass ? [] : ["dual_account_accounting_missing"]),
    ...(input.hedgeCyclePnlPass ? [] : ["hedge_cycle_pnl_not_pass"]),
    ...(input.hedgeRatioControlPass ? [] : ["hedge_ratio_control_not_pass"]),
    ...(input.netExposureControlPass ? [] : ["net_exposure_control_not_pass"]),
    ...(input.legMismatchSimulationPass ? [] : ["leg_mismatch_simulation_not_pass"]),
    ...(input.rebateDependencyPass ? [] : ["rebate_dependency_not_pass"])
  ];
  const warnings = [
    ...(input.dualAccountPaperReplayPass ? [] : ["dual_account_paper_replay_missing"]),
    ...(input.humanReviewPass ? [] : ["human_review_missing"])
  ];
  const maxAllowedStage: DualAccountPromotionDecision["maxAllowedStage"] =
    blockedReasons.length > 0 ? "research_only"
      : !input.dualAccountPaperReplayPass ? "observe_only"
        : !input.humanReviewPass ? "dual_account_paper_replay_candidate"
          : "manual_review_required";
  return { ...input, maxAllowedStage, blockedReasons, warnings, liveAllowed: false };
}

export interface DualAccountPromotionReevaluation {
  generatedAt: string;
  replayEvidencePresent: boolean;
  robustnessVerdict: string;
  eligibilityPass: boolean;
  rankingPrimaryMetric: "hedge_cycle" | "invalid";
  decision: DualAccountPromotionDecision;
  verdict: "research_only" | "observe_only" | "dual_account_paper_replay_candidate" | "reject";
  reasons: string[];
}

export function reevaluateDualAccountPromotion(input: {
  replayEvidencePresent: boolean;
  robustnessVerdict: string;
  eligibilityPass: boolean;
  rankingPrimaryMetric: "hedge_cycle" | "invalid";
  decision: DualAccountPromotionDecision;
}): DualAccountPromotionReevaluation {
  const reasons = [
    ...(input.replayEvidencePresent ? [] : ["dual_account_replay_missing"]),
    ...(input.eligibilityPass ? [] : ["expanded_paper_replay_eligibility_not_passed"]),
    ...(input.rankingPrimaryMetric === "hedge_cycle" ? [] : ["ranking_primary_metric_invalid"]),
    ...(input.decision.blockedReasons.length > 0 ? input.decision.blockedReasons : [])
  ];
  const verdict: DualAccountPromotionReevaluation["verdict"] = reasons.some((reason) => reason.includes("blocked") || reason.includes("invalid")) ? "reject"
    : input.decision.maxAllowedStage === "dual_account_paper_replay_candidate" && input.eligibilityPass ? "dual_account_paper_replay_candidate"
      : input.decision.maxAllowedStage === "observe_only" ? "observe_only"
        : "research_only";
  return { generatedAt: new Date().toISOString(), ...input, verdict, reasons };
}
