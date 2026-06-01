export interface BreakoutQualityInput {
  priceBreakScore: number;
  volumeScore: number;
  trendScore: number;
  retestScore: number;
  spreadSlippageScore: number;
  orderBookDepthScore?: number;
  cancellationRisk?: number;
  longUpperWick?: boolean;
  closedBackBelowLevel?: boolean;
  volumeSpikeNoContinuation?: boolean;
  spreadWidening?: boolean;
  estimatedSlippageHigh?: boolean;
  orderbookDepthDrop?: boolean;
}

export interface BreakoutQualityResult {
  breakoutQuality: "high" | "medium" | "low";
  fakeBreakoutRisk: "low" | "medium" | "high";
  action: "allow_observe" | "wait_retest" | "reject_signal";
  score: number;
  reasons: string[];
}

export function evaluateBreakoutQuality(input: BreakoutQualityInput): BreakoutQualityResult {
  const reasons: string[] = [];
  const depthScore = input.orderBookDepthScore ?? 0.5;
  const cancellationRisk = input.cancellationRisk ?? 0;
  let score =
    input.priceBreakScore * 0.22 +
    input.volumeScore * 0.18 +
    input.trendScore * 0.2 +
    input.retestScore * 0.18 +
    input.spreadSlippageScore * 0.12 +
    depthScore * 0.1 -
    cancellationRisk * 0.2;

  const dangerFlags = [
    ["long upper wick", input.longUpperWick],
    ["breakout closed back below level", input.closedBackBelowLevel],
    ["volume spike without continuation", input.volumeSpikeNoContinuation],
    ["spread widening", input.spreadWidening],
    ["estimated slippage high", input.estimatedSlippageHigh],
    ["orderbook depth dropped", input.orderbookDepthDrop]
  ] as const;

  for (const [reason, active] of dangerFlags) {
    if (active) {
      score -= 0.15;
      reasons.push(reason);
    }
  }

  score = Math.max(0, Math.min(1, score));
  const breakoutQuality = score >= 0.72 ? "high" : score >= 0.5 ? "medium" : "low";
  const fakeBreakoutRisk = reasons.length >= 2 || score < 0.45 ? "high" : reasons.length === 1 || score < 0.65 ? "medium" : "low";
  const action = fakeBreakoutRisk === "high" || breakoutQuality === "low" ? "reject_signal" : breakoutQuality === "medium" ? "wait_retest" : "allow_observe";

  return {
    breakoutQuality,
    fakeBreakoutRisk,
    action,
    score: Math.round(score * 1e6) / 1e6,
    reasons
  };
}
