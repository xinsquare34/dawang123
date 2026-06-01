export interface PaperReplayEligibility {
  candidateId: string;
  hasMultiDatasetSupport: boolean;
  hasMultiTimeframeSupport: boolean;
  rebateDependencyAcceptable: boolean;
  executionFragilityAcceptable: boolean;
  riskBudgetPass: boolean;
  crossRegimePass: boolean;
  humanReviewRequired: boolean;
  eligibleForPaperReplay: boolean;
  blockingReasons: string[];
  warnings: string[];
}

export function evaluatePaperReplayEligibility(input: {
  candidateId: string;
  datasetCount: number;
  timeframeCount: number;
  rebateDependencyHigh?: boolean;
  executionFragilityHigh?: boolean;
  riskBudgetBreach?: boolean;
  crossRegimeVerdict?: string;
  hasHumanReview?: boolean;
}): PaperReplayEligibility {
  const blockingReasons: string[] = [];
  const hasMultiDatasetSupport = input.datasetCount >= 2;
  const hasMultiTimeframeSupport = input.timeframeCount >= 2;
  const rebateDependencyAcceptable = !input.rebateDependencyHigh;
  const executionFragilityAcceptable = !input.executionFragilityHigh;
  const riskBudgetPass = !input.riskBudgetBreach;
  const crossRegimePass = input.crossRegimeVerdict === "pass" || input.crossRegimeVerdict === "observe_only";
  if (!hasMultiDatasetSupport) blockingReasons.push("single_dataset_not_eligible_for_paper_replay");
  if (!hasMultiTimeframeSupport) blockingReasons.push("single_timeframe_not_eligible_for_paper_replay");
  if (!rebateDependencyAcceptable) blockingReasons.push("rebate_dependency_high");
  if (!executionFragilityAcceptable) blockingReasons.push("execution_fragility_high");
  if (!riskBudgetPass) blockingReasons.push("risk_budget_breach");
  if (!crossRegimePass) blockingReasons.push("cross_regime_not_passed");
  return {
    candidateId: input.candidateId,
    hasMultiDatasetSupport,
    hasMultiTimeframeSupport,
    rebateDependencyAcceptable,
    executionFragilityAcceptable,
    riskBudgetPass,
    crossRegimePass,
    humanReviewRequired: !input.hasHumanReview,
    eligibleForPaperReplay: blockingReasons.length === 0,
    blockingReasons,
    warnings: [!input.hasHumanReview ? "human_review_required_before_expanded_paper_replay" : ""].filter(Boolean)
  };
}
