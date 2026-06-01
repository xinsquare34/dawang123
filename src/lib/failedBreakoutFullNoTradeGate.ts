import { evaluateNoTradeDecision, type NoTradeDecision } from "./noTradePolicy.ts";

export interface FailedBreakoutFullNoTradeDecision {
  failedBreakoutRiskScore: number;
  closeBackInsideBars: number;
  wickRejectionScore: number;
  retestHeld: boolean;
  verdict: "pass" | "observe_only" | "no_trade" | "blocked";
  noTradeDecision: NoTradeDecision | null;
  reasons: string[];
}

export function evaluateFailedBreakoutFullNoTrade(input: { timestamp: number; symbol: string; timeframe: string; failedBreakoutRiskScore: number; closeBackInsideBars: number; wickRejectionScore: number; retestHeld: boolean }): FailedBreakoutFullNoTradeDecision {
  const reasons = [
    ...(input.failedBreakoutRiskScore >= 55 ? ["failed_breakout_risk_high"] : []),
    ...(input.closeBackInsideBars > 0 ? ["close_back_inside_range"] : []),
    ...(input.wickRejectionScore >= 60 ? ["wick_rejection_high"] : []),
    ...(input.retestHeld ? [] : ["retest_not_held"])
  ];
  const hardBlock = input.closeBackInsideBars > 0 || input.wickRejectionScore >= 75 || input.failedBreakoutRiskScore >= 75;
  const verdict: FailedBreakoutFullNoTradeDecision["verdict"] = hardBlock ? "blocked" : reasons.length > 0 ? "no_trade" : input.failedBreakoutRiskScore >= 35 ? "observe_only" : "pass";
  const noTradeDecision = verdict === "pass" ? null : evaluateNoTradeDecision({ timestamp: input.timestamp, symbol: input.symbol, timeframe: input.timeframe, reason: "failed_breakout_risk", confidence: Math.min(1, input.failedBreakoutRiskScore / 100), avoidedRiskEstimate: input.failedBreakoutRiskScore, hardBlock });
  return { failedBreakoutRiskScore: input.failedBreakoutRiskScore, closeBackInsideBars: input.closeBackInsideBars, wickRejectionScore: input.wickRejectionScore, retestHeld: input.retestHeld, verdict, noTradeDecision, reasons };
}
