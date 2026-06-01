export interface FakeBreakoutRule {
  ruleId: string;
  wickRatioThreshold: number;
  volumeContinuationRequired: boolean;
  closeBackInsideLevelBars: number;
  retestRequired: boolean;
  spreadProxyMax: number;
  volatilitySpikeBlock: boolean;
  btcConfirmationRequired: boolean;
  version: string;
}

export interface BreakoutObservation {
  id: string;
  wickRatio: number;
  volumeContinuation: boolean;
  closeBackInsideBars: number;
  retestHeld: boolean;
  spreadProxy: number;
  volatilitySpike: boolean;
  btcConfirmed: boolean;
  realizedOutcomePct?: number;
}

export interface FakeBreakoutFilterResult {
  detectedBreakouts: number;
  rejectedBreakouts: number;
  allowedBreakouts: number;
  falsePositiveEstimate: number;
  avoidedLossEstimate: number;
  missedOpportunityEstimate: number;
  verdict: "reject_filter" | "observe_only" | "research_candidate";
}

export const DEFAULT_FAKE_BREAKOUT_RULE: FakeBreakoutRule = {
  ruleId: "fake_breakout_filter_v1",
  wickRatioThreshold: 0.55,
  volumeContinuationRequired: true,
  closeBackInsideLevelBars: 3,
  retestRequired: true,
  spreadProxyMax: 0.0008,
  volatilitySpikeBlock: true,
  btcConfirmationRequired: false,
  version: "1.0.0"
};

function shouldReject(rule: FakeBreakoutRule, observation: BreakoutObservation): boolean {
  return observation.wickRatio > rule.wickRatioThreshold
    || (rule.volumeContinuationRequired && !observation.volumeContinuation)
    || observation.closeBackInsideBars <= rule.closeBackInsideLevelBars
    || (rule.retestRequired && !observation.retestHeld)
    || observation.spreadProxy > rule.spreadProxyMax
    || (rule.volatilitySpikeBlock && observation.volatilitySpike)
    || (rule.btcConfirmationRequired && !observation.btcConfirmed);
}

export function evaluateFakeBreakoutFilter(input: {
  observations: BreakoutObservation[];
  rule?: FakeBreakoutRule;
}): FakeBreakoutFilterResult {
  const rule = input.rule ?? DEFAULT_FAKE_BREAKOUT_RULE;
  const rejected = input.observations.filter((observation) => shouldReject(rule, observation));
  const allowed = input.observations.filter((observation) => !shouldReject(rule, observation));
  const avoidedLossEstimate = rejected.filter((observation) => (observation.realizedOutcomePct ?? -0.01) < 0).reduce((sum, observation) => sum + Math.abs(observation.realizedOutcomePct ?? -0.01), 0);
  const missedOpportunityEstimate = rejected.filter((observation) => (observation.realizedOutcomePct ?? 0) > 0).reduce((sum, observation) => sum + (observation.realizedOutcomePct ?? 0), 0);
  const falsePositiveEstimate = rejected.length === 0 ? 0 : rejected.filter((observation) => (observation.realizedOutcomePct ?? 0) > 0).length / rejected.length;
  const verdict = input.observations.length < 5 ? "observe_only" : falsePositiveEstimate > 0.5 ? "reject_filter" : "research_candidate";
  return { detectedBreakouts: input.observations.length, rejectedBreakouts: rejected.length, allowedBreakouts: allowed.length, falsePositiveEstimate, avoidedLossEstimate, missedOpportunityEstimate, verdict };
}

export function buildSyntheticBreakoutObservations(): BreakoutObservation[] {
  return [
    { id: "bo_1", wickRatio: 0.7, volumeContinuation: false, closeBackInsideBars: 1, retestHeld: false, spreadProxy: 0.0009, volatilitySpike: true, btcConfirmed: true, realizedOutcomePct: -0.012 },
    { id: "bo_2", wickRatio: 0.25, volumeContinuation: true, closeBackInsideBars: 10, retestHeld: true, spreadProxy: 0.0003, volatilitySpike: false, btcConfirmed: true, realizedOutcomePct: 0.018 },
    { id: "bo_3", wickRatio: 0.62, volumeContinuation: true, closeBackInsideBars: 2, retestHeld: false, spreadProxy: 0.0004, volatilitySpike: false, btcConfirmed: true, realizedOutcomePct: -0.009 },
    { id: "bo_4", wickRatio: 0.2, volumeContinuation: false, closeBackInsideBars: 4, retestHeld: true, spreadProxy: 0.0005, volatilitySpike: false, btcConfirmed: false, realizedOutcomePct: -0.004 },
    { id: "bo_5", wickRatio: 0.35, volumeContinuation: true, closeBackInsideBars: 8, retestHeld: true, spreadProxy: 0.0002, volatilitySpike: false, btcConfirmed: true, realizedOutcomePct: 0.011 }
  ];
}
