export interface AntiChurnGateDecision {
  barsSinceLastCycle: number;
  expectedNetEdgePct: number;
  expectedTurnoverPct: number;
  turnoverToExpectedEdge: number;
  cooldownPass: boolean;
  edgeDensityPass: boolean;
  verdict: "pass" | "observe_only" | "blocked";
  reasons: string[];
}

export function evaluateAntiChurnHedgeGate(input: { barsSinceLastCycle: number; minBarsBetweenCycles?: number; expectedNetEdgePct: number; expectedTurnoverPct: number; maxTurnoverToEdge?: number }): AntiChurnGateDecision {
  const minBarsBetweenCycles = input.minBarsBetweenCycles ?? 24;
  const maxTurnoverToEdge = input.maxTurnoverToEdge ?? 550;
  const turnoverToExpectedEdge = input.expectedNetEdgePct <= 0 ? Infinity : input.expectedTurnoverPct / input.expectedNetEdgePct;
  const cooldownPass = input.barsSinceLastCycle >= minBarsBetweenCycles;
  const edgeDensityPass = turnoverToExpectedEdge <= maxTurnoverToEdge;
  const reasons = [
    ...(cooldownPass ? [] : ["cooldown_not_met"]),
    ...(edgeDensityPass ? [] : ["turnover_to_edge_too_high"])
  ];
  const verdict: AntiChurnGateDecision["verdict"] = !cooldownPass ? "observe_only" : !edgeDensityPass ? "blocked" : "pass";
  return { barsSinceLastCycle: input.barsSinceLastCycle, expectedNetEdgePct: input.expectedNetEdgePct, expectedTurnoverPct: input.expectedTurnoverPct, turnoverToExpectedEdge, cooldownPass, edgeDensityPass, verdict, reasons };
}
