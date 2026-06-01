import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type NoTradeReason =
  | "insufficient_edge"
  | "failed_breakout_risk"
  | "rebate_dependency_high"
  | "no_rebate_survival_failed"
  | "mismatch_risk_high"
  | "regime_not_supported"
  | "cost_buffer_not_met"
  | "volatility_too_low"
  | "volatility_too_high"
  | "liquidity_proxy_bad";

export interface NoTradeDecision {
  timestamp: number;
  symbol: string;
  timeframe: string;
  reason: NoTradeReason;
  confidence: number;
  wouldHaveOpenedLegacyCycle: boolean;
  avoidedRiskEstimate: number;
  missedOpportunityEstimate: number;
  verdict: "no_trade" | "observe_only" | "blocked";
}

export interface NoTradeSummary {
  total: number;
  byReason: Record<string, number>;
  avoidedRiskEstimate: number;
  missedOpportunityEstimate: number;
  verdict: "pass" | "warning" | "overfiltered" | "underfiltered";
}

export function evaluateNoTradeDecision(input: {
  timestamp: number;
  symbol: string;
  timeframe: string;
  reason: NoTradeReason;
  confidence?: number;
  wouldHaveOpenedLegacyCycle?: boolean;
  avoidedRiskEstimate?: number;
  missedOpportunityEstimate?: number;
  hardBlock?: boolean;
}): NoTradeDecision {
  const confidence = Math.max(0, Math.min(1, input.confidence ?? 0.7));
  const verdict: NoTradeDecision["verdict"] = input.hardBlock ? "blocked" : confidence >= 0.65 ? "no_trade" : "observe_only";
  return {
    timestamp: input.timestamp,
    symbol: input.symbol,
    timeframe: input.timeframe,
    reason: input.reason,
    confidence,
    wouldHaveOpenedLegacyCycle: input.wouldHaveOpenedLegacyCycle ?? true,
    avoidedRiskEstimate: input.avoidedRiskEstimate ?? 0,
    missedOpportunityEstimate: input.missedOpportunityEstimate ?? 0,
    verdict
  };
}

export function recordNoTradeOpportunity(decisions: NoTradeDecision[], decision: NoTradeDecision): NoTradeDecision[] {
  return [...decisions, decision];
}

export function summarizeNoTradeDecisions(decisions: NoTradeDecision[]): NoTradeSummary {
  const byReason: Record<string, number> = {};
  for (const decision of decisions) byReason[decision.reason] = (byReason[decision.reason] ?? 0) + 1;
  const avoidedRiskEstimate = decisions.reduce((sum, decision) => sum + decision.avoidedRiskEstimate, 0);
  const missedOpportunityEstimate = decisions.reduce((sum, decision) => sum + decision.missedOpportunityEstimate, 0);
  const verdict: NoTradeSummary["verdict"] =
    decisions.length === 0 ? "underfiltered"
      : decisions.length > 1000 && avoidedRiskEstimate <= missedOpportunityEstimate ? "overfiltered"
        : missedOpportunityEstimate > avoidedRiskEstimate * 1.5 ? "warning"
          : "pass";
  return { total: decisions.length, byReason, avoidedRiskEstimate, missedOpportunityEstimate, verdict };
}

export function writeNoTradeSummary(summary: NoTradeSummary, outputPath = "k线数据分析/indexes/no_trade_opportunity_audit.json"): NoTradeSummary {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(summary, null, 2)}\n`);
  return summary;
}
