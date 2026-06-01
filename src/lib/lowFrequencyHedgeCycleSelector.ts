import type { NoTradeDecision } from "./noTradePolicy.ts";

export interface LowFrequencyOpportunity {
  opportunityId: string;
  qualityScore: number;
  finalDecision: "allow" | "allow_small_size" | "observe_only" | "no_trade" | "blocked";
  reason: string;
}

export interface LowFrequencySelectionResult {
  candidateCountBefore: number;
  selectedCount: number;
  rejectedCount: number;
  observeOnlyCount: number;
  blockedCount: number;
  selectionReasons: string[];
  blockedReasons: string[];
  turnoverReductionPct: number;
  expectedQualityImprovement: number;
  verdict: "pass" | "pass_with_warning" | "insufficient_opportunities" | "blocked";
}

export function selectLowFrequencyHedgeCycles(input: { opportunities: LowFrequencyOpportunity[]; noTradeDecisions?: NoTradeDecision[]; minSelected?: number }): LowFrequencySelectionResult {
  const selected = input.opportunities.filter((item) => item.finalDecision === "allow" || item.finalDecision === "allow_small_size");
  const observeOnly = input.opportunities.filter((item) => item.finalDecision === "observe_only" || item.finalDecision === "no_trade");
  const blocked = input.opportunities.filter((item) => item.finalDecision === "blocked");
  const candidateCountBefore = input.opportunities.length;
  const selectedCount = selected.length;
  const avgAll = candidateCountBefore === 0 ? 0 : input.opportunities.reduce((sum, item) => sum + item.qualityScore, 0) / candidateCountBefore;
  const avgSelected = selectedCount === 0 ? 0 : selected.reduce((sum, item) => sum + item.qualityScore, 0) / selectedCount;
  const turnoverReductionPct = candidateCountBefore === 0 ? 0 : 1 - selectedCount / candidateCountBefore;
  const expectedQualityImprovement = avgSelected - avgAll;
  const blockedReasons = [...new Set(blocked.map((item) => item.reason))];
  const selectionReasons = [...new Set(selected.map((item) => item.reason))];
  const verdict: LowFrequencySelectionResult["verdict"] =
    candidateCountBefore === 0 || selectedCount < (input.minSelected ?? 5) ? "insufficient_opportunities"
      : selectedCount === 0 ? "blocked"
        : expectedQualityImprovement > 10 ? "pass"
          : "pass_with_warning";
  return { candidateCountBefore, selectedCount, rejectedCount: blocked.length, observeOnlyCount: observeOnly.length, blockedCount: blocked.length, selectionReasons, blockedReasons, turnoverReductionPct, expectedQualityImprovement, verdict };
}
