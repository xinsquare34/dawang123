import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { NoTradeDecision } from "./noTradePolicy.ts";

export interface NoTradeOpportunityAudit {
  totalOpportunities: number;
  noTradeCount: number;
  noTradeRate: number;
  avoidedLossEstimate: number;
  missedProfitEstimate: number;
  falseBlockEstimate: number;
  topNoTradeReasons: string[];
  verdict: "pass" | "warning" | "overfiltered" | "underfiltered" | "insufficient_opportunities";
  warnings: string[];
}

export function buildNoTradeOpportunityAudit(input: {
  decisions: NoTradeDecision[];
  selectedCount?: number;
  qualityImproved?: boolean;
  minSelected?: number;
}): NoTradeOpportunityAudit {
  const totalOpportunities = input.decisions.length + (input.selectedCount ?? 0);
  const noTradeCount = input.decisions.filter((decision) => decision.verdict === "no_trade" || decision.verdict === "blocked").length;
  const noTradeRate = totalOpportunities === 0 ? 0 : noTradeCount / totalOpportunities;
  const avoidedLossEstimate = input.decisions.reduce((sum, decision) => sum + decision.avoidedRiskEstimate, 0);
  const missedProfitEstimate = input.decisions.reduce((sum, decision) => sum + decision.missedOpportunityEstimate, 0);
  const falseBlockEstimate = input.decisions
    .filter((decision) => decision.missedOpportunityEstimate > decision.avoidedRiskEstimate)
    .reduce((sum, decision) => sum + decision.missedOpportunityEstimate - decision.avoidedRiskEstimate, 0);
  const byReason: Record<string, number> = {};
  for (const decision of input.decisions) byReason[decision.reason] = (byReason[decision.reason] ?? 0) + 1;
  const topNoTradeReasons = Object.entries(byReason).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([reason]) => reason);
  const minSelected = input.minSelected ?? 8;
  const warnings = [
    ...((input.selectedCount ?? 0) < minSelected ? ["insufficient_selected_cycles"] : []),
    ...(noTradeRate > 0.98 ? ["very_high_no_trade_rate"] : []),
    ...(falseBlockEstimate > avoidedLossEstimate * 0.5 ? ["possible_false_blocks"] : [])
  ];
  const verdict: NoTradeOpportunityAudit["verdict"] =
    totalOpportunities === 0 ? "underfiltered"
      : (input.selectedCount ?? 0) < minSelected ? "insufficient_opportunities"
        : noTradeRate > 0.97 && !input.qualityImproved ? "overfiltered"
          : avoidedLossEstimate < missedProfitEstimate ? "warning"
            : "pass";
  return { totalOpportunities, noTradeCount, noTradeRate, avoidedLossEstimate, missedProfitEstimate, falseBlockEstimate, topNoTradeReasons, verdict, warnings };
}

export function writeNoTradeOpportunityAudit(report: NoTradeOpportunityAudit, outputPath = "k线数据分析/indexes/no_trade_opportunity_audit.json"): NoTradeOpportunityAudit {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
