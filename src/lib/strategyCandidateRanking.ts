export interface ScoreComponents {
  netAfterCostScore: number;
  drawdownScore: number;
  stabilityScore: number;
  crossRegimeScore: number;
  multiTimeframeScore: number;
  executionQualityScore: number;
  rebateIndependenceScore: number;
  failureMemoryPenalty: number;
  riskBudgetScore: number;
  totalScore: number;
}

export type CandidateVerdict = "reject" | "needs_more_data" | "observe_only" | "paper_replay_candidate" | "human_review_required";

export interface StrategyCandidate {
  candidateId: string;
  strategyFamily: string;
  entryRuleId: string;
  exitRuleIds: string[];
  stoplossConfig: Record<string, number>;
  takeprofitConfig: Record<string, number>;
  trailingConfig: Record<string, number>;
  timeStopConfig: Record<string, number>;
  sizingRuleId: string;
  costScenario: string;
  datasets: string[];
  scoreComponents: ScoreComponents;
  verdict: CandidateVerdict;
  downgradeReasons: string[];
}

export function computeCandidateScore(input: {
  netAfterCost: number;
  maxDrawdown: number;
  stabilityScore: number;
  crossRegimeScore: number;
  multiTimeframeScore: number;
  executionFragilityScore: number;
  rebateDependencyScore: number;
  failureCount: number;
  riskBudgetBreaches: number;
}): ScoreComponents {
  const netAfterCostScore = Math.max(0, Math.min(100, 50 + input.netAfterCost));
  const drawdownScore = Math.max(0, 100 - input.maxDrawdown * 100);
  const executionQualityScore = Math.max(0, 100 - input.executionFragilityScore);
  const rebateIndependenceScore = Math.max(0, 100 - input.rebateDependencyScore * 100);
  const failureMemoryPenalty = Math.min(40, input.failureCount * 8);
  const riskBudgetScore = Math.max(0, 100 - input.riskBudgetBreaches * 25);
  const totalScore = Math.round(
    netAfterCostScore * 0.18
    + drawdownScore * 0.14
    + input.stabilityScore * 0.14
    + input.crossRegimeScore * 0.1
    + input.multiTimeframeScore * 0.1
    + executionQualityScore * 0.12
    + rebateIndependenceScore * 0.1
    + riskBudgetScore * 0.12
    - failureMemoryPenalty
  );
  return { netAfterCostScore, drawdownScore, stabilityScore: input.stabilityScore, crossRegimeScore: input.crossRegimeScore, multiTimeframeScore: input.multiTimeframeScore, executionQualityScore, rebateIndependenceScore, failureMemoryPenalty, riskBudgetScore, totalScore: Math.max(0, Math.min(100, totalScore)) };
}

export function createStrategyCandidate(input: Omit<StrategyCandidate, "scoreComponents" | "verdict" | "downgradeReasons"> & {
  scoreInputs: Parameters<typeof computeCandidateScore>[0];
}): StrategyCandidate {
  const scoreComponents = computeCandidateScore(input.scoreInputs);
  const downgradeReasons = [
    ...(input.datasets.length < 2 ? ["single_dataset_not_robust"] : []),
    ...(input.scoreInputs.rebateDependencyScore > 0.5 ? ["rebate_dependency_high"] : []),
    ...(input.scoreInputs.executionFragilityScore > 50 ? ["execution_fragile"] : []),
    ...(input.scoreInputs.riskBudgetBreaches > 0 ? ["risk_budget_breach"] : [])
  ];
  const verdict: CandidateVerdict =
    downgradeReasons.includes("rebate_dependency_high") || downgradeReasons.includes("risk_budget_breach") ? "reject"
      : downgradeReasons.includes("execution_fragile") ? "observe_only"
        : input.datasets.length < 2 ? "needs_more_data"
          : scoreComponents.totalScore >= 85 ? "human_review_required"
            : scoreComponents.totalScore >= 70 ? "paper_replay_candidate"
              : scoreComponents.totalScore >= 50 ? "observe_only"
                : "reject";
  return {
    candidateId: input.candidateId,
    strategyFamily: input.strategyFamily,
    entryRuleId: input.entryRuleId,
    exitRuleIds: input.exitRuleIds,
    stoplossConfig: input.stoplossConfig,
    takeprofitConfig: input.takeprofitConfig,
    trailingConfig: input.trailingConfig,
    timeStopConfig: input.timeStopConfig,
    sizingRuleId: input.sizingRuleId,
    costScenario: input.costScenario,
    datasets: input.datasets,
    scoreComponents,
    verdict,
    downgradeReasons
  };
}

export function rankStrategyCandidates(candidates: StrategyCandidate[]): StrategyCandidate[] {
  const verdictRank: Record<CandidateVerdict, number> = { human_review_required: 5, paper_replay_candidate: 4, observe_only: 3, needs_more_data: 2, reject: 1 };
  return [...candidates].sort((a, b) => {
    const rankDiff = verdictRank[b.verdict] - verdictRank[a.verdict];
    return rankDiff !== 0 ? rankDiff : b.scoreComponents.totalScore - a.scoreComponents.totalScore;
  });
}

export function summarizeCandidateRanking(candidates: StrategyCandidate[]): { total: number; rejected: number; paperReplayCandidates: number; rebateDependent: number; executionFragile: number; riskBudgetBreached: number } {
  return {
    total: candidates.length,
    rejected: candidates.filter((candidate) => candidate.verdict === "reject").length,
    paperReplayCandidates: candidates.filter((candidate) => candidate.verdict === "paper_replay_candidate").length,
    rebateDependent: candidates.filter((candidate) => candidate.downgradeReasons.includes("rebate_dependency_high")).length,
    executionFragile: candidates.filter((candidate) => candidate.downgradeReasons.includes("execution_fragile")).length,
    riskBudgetBreached: candidates.filter((candidate) => candidate.downgradeReasons.includes("risk_budget_breach")).length
  };
}
