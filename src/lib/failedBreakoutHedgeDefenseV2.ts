export interface FailedBreakoutRiskScore {
  wickRejectionScore: number;
  closeBackInsideRangeScore: number;
  volumeContinuationScore: number;
  retestFailureScore: number;
  atrSpikeScore: number;
  spreadProxyScore: number;
  crossSymbolConfirmationScore: number;
  hedgeMismatchRiskScore: number;
  totalRiskScore: number;
  verdict: "allow" | "wait_retest" | "protection_only" | "reduce_trend_leg" | "close_both_simulated" | "blocked";
  reasons: string[];
}

export function scoreFailedBreakoutRisk(input: {
  wickRatio: number;
  closeBackInsideRange: boolean;
  volumeContinuationRatio: number;
  retestHeld: boolean;
  atrSpikeRatio: number;
  spreadProxyPct: number;
  crossSymbolConfirmed: boolean;
  hedgeMismatchRisk: "low" | "medium" | "high";
}): FailedBreakoutRiskScore {
  const wickRejectionScore = Math.min(25, Math.max(0, input.wickRatio * 25));
  const closeBackInsideRangeScore = input.closeBackInsideRange ? 25 : 0;
  const volumeContinuationScore = input.volumeContinuationRatio < 0.85 ? 15 : input.volumeContinuationRatio < 1 ? 8 : 0;
  const retestFailureScore = input.retestHeld ? 0 : 15;
  const atrSpikeScore = input.atrSpikeRatio > 1.8 ? 10 : input.atrSpikeRatio > 1.3 ? 5 : 0;
  const spreadProxyScore = input.spreadProxyPct > 0.0015 ? 10 : input.spreadProxyPct > 0.0008 ? 5 : 0;
  const crossSymbolConfirmationScore = input.crossSymbolConfirmed ? 0 : 8;
  const hedgeMismatchRiskScore = input.hedgeMismatchRisk === "high" ? 15 : input.hedgeMismatchRisk === "medium" ? 7 : 0;
  const totalRiskScore = wickRejectionScore + closeBackInsideRangeScore + volumeContinuationScore + retestFailureScore + atrSpikeScore + spreadProxyScore + crossSymbolConfirmationScore + hedgeMismatchRiskScore;
  const reasons = [
    ...(wickRejectionScore >= 15 ? ["wick_rejection_high"] : []),
    ...(input.closeBackInsideRange ? ["close_back_inside_range"] : []),
    ...(volumeContinuationScore > 0 ? ["volume_continuation_failed"] : []),
    ...(retestFailureScore > 0 ? ["retest_not_confirmed"] : []),
    ...(hedgeMismatchRiskScore >= 15 ? ["hedge_mismatch_high"] : [])
  ];
  const verdict: FailedBreakoutRiskScore["verdict"] =
    totalRiskScore >= 65 ? "blocked"
      : input.closeBackInsideRange && !input.retestHeld ? "wait_retest"
        : totalRiskScore >= 45 ? "protection_only"
          : totalRiskScore >= 30 ? "reduce_trend_leg"
            : totalRiskScore >= 18 ? "wait_retest"
              : "allow";
  return { wickRejectionScore, closeBackInsideRangeScore, volumeContinuationScore, retestFailureScore, atrSpikeScore, spreadProxyScore, crossSymbolConfirmationScore, hedgeMismatchRiskScore, totalRiskScore, verdict, reasons };
}

export function blockUnsafeFailedBreakout(score: FailedBreakoutRiskScore): boolean {
  return score.verdict === "blocked" || score.verdict === "close_both_simulated";
}
