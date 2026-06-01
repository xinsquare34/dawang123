import type { NoTradeDecision } from "./noTradePolicy.ts";
import { evaluateNoTradeDecision } from "./noTradePolicy.ts";

export interface FailedBreakoutHardBlockResult {
  closeBackInsideBars: number;
  wickRejectionScore: number;
  volumeContinuationScore: number;
  retestHeld: boolean;
  riskScore: number;
  verdict: "pass" | "wait_retest" | "no_trade" | "blocked";
  noTradeDecision: NoTradeDecision | null;
  reasons: string[];
}

export function evaluateFailedBreakoutHardBlocker(input: {
  timestamp: number;
  symbol: string;
  timeframe: string;
  closeBackInsideBars: number;
  wickRejectionScore: number;
  volumeContinuationScore: number;
  retestHeld: boolean;
  legacyWouldOpen?: boolean;
}): FailedBreakoutHardBlockResult {
  const riskScore = (input.closeBackInsideBars > 0 ? 35 : 0)
    + input.wickRejectionScore * 0.3
    + (100 - input.volumeContinuationScore) * 0.2
    + (input.retestHeld ? 0 : 25);
  const reasons = [
    ...(input.closeBackInsideBars > 0 ? ["close_back_inside_range"] : []),
    ...(input.wickRejectionScore >= 65 ? ["wick_rejection_high"] : []),
    ...(input.volumeContinuationScore < 50 ? ["volume_spike_without_continuation"] : []),
    ...(input.retestHeld ? [] : ["retest_not_held"])
  ];
  const verdict: FailedBreakoutHardBlockResult["verdict"] =
    input.closeBackInsideBars > 0 || input.wickRejectionScore >= 75 || !input.retestHeld ? "blocked"
      : input.volumeContinuationScore < 60 ? "wait_retest"
        : riskScore >= 50 ? "no_trade"
          : "pass";
  const noTradeDecision = verdict === "pass" ? null : evaluateNoTradeDecision({
    timestamp: input.timestamp,
    symbol: input.symbol,
    timeframe: input.timeframe,
    reason: "failed_breakout_risk",
    confidence: Math.min(1, riskScore / 100),
    wouldHaveOpenedLegacyCycle: input.legacyWouldOpen ?? true,
    avoidedRiskEstimate: riskScore,
    hardBlock: verdict === "blocked"
  });
  return { closeBackInsideBars: input.closeBackInsideBars, wickRejectionScore: input.wickRejectionScore, volumeContinuationScore: input.volumeContinuationScore, retestHeld: input.retestHeld, riskScore, verdict, noTradeDecision, reasons };
}
