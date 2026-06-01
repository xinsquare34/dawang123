import type { HedgeCycle } from "./hedgeCycle.ts";

export type DualLegExecutionScenarioId =
  | "long_filled_short_failed"
  | "short_filled_long_failed"
  | "long_delay_1bar"
  | "short_delay_1bar"
  | "long_slippage_2x"
  | "short_slippage_2x"
  | "partial_fill_mismatch"
  | "one_leg_exit_failed"
  | "hedge_break_event"
  | "emergency_close_both_legs";

export interface DualLegExecutionSimulationResult {
  scenarioId: DualLegExecutionScenarioId;
  entrySyncScore: number;
  exitSyncScore: number;
  legMismatchRisk: "low" | "medium" | "high";
  executionMismatchCost: number;
  hedgeBreakLoss: number;
  emergencyCloseRequired: boolean;
  verdict: "pass" | "warning" | "blocked";
}

const SCENARIOS: DualLegExecutionScenarioId[] = [
  "long_filled_short_failed",
  "short_filled_long_failed",
  "long_delay_1bar",
  "short_delay_1bar",
  "long_slippage_2x",
  "short_slippage_2x",
  "partial_fill_mismatch",
  "one_leg_exit_failed",
  "hedge_break_event",
  "emergency_close_both_legs"
];

export function simulateDualLegExecutionScenario(cycle: HedgeCycle, scenarioId: DualLegExecutionScenarioId): DualLegExecutionSimulationResult {
  if (!cycle.longLeg || !cycle.shortLeg) {
    return { scenarioId, entrySyncScore: 0, exitSyncScore: 0, legMismatchRisk: "high", executionMismatchCost: cycle.grossExposure * 0.01, hedgeBreakLoss: cycle.grossExposure * 0.02, emergencyCloseRequired: true, verdict: "blocked" };
  }
  const baseNotional = cycle.grossExposure;
  const costMultiplier: Record<DualLegExecutionScenarioId, number> = {
    long_filled_short_failed: 0.015,
    short_filled_long_failed: 0.015,
    long_delay_1bar: 0.002,
    short_delay_1bar: 0.002,
    long_slippage_2x: 0.0015,
    short_slippage_2x: 0.0015,
    partial_fill_mismatch: 0.006,
    one_leg_exit_failed: 0.012,
    hedge_break_event: 0.02,
    emergency_close_both_legs: 0.008
  };
  const executionMismatchCost = baseNotional * costMultiplier[scenarioId];
  const blocked = ["long_filled_short_failed", "short_filled_long_failed", "one_leg_exit_failed", "hedge_break_event"].includes(scenarioId);
  const warning = ["partial_fill_mismatch", "emergency_close_both_legs"].includes(scenarioId);
  return {
    scenarioId,
    entrySyncScore: blocked ? 20 : warning ? 55 : 85,
    exitSyncScore: scenarioId === "one_leg_exit_failed" ? 15 : warning ? 60 : 85,
    legMismatchRisk: blocked ? "high" : warning ? "medium" : "low",
    executionMismatchCost,
    hedgeBreakLoss: blocked ? baseNotional * 0.025 : executionMismatchCost,
    emergencyCloseRequired: scenarioId === "emergency_close_both_legs" || blocked,
    verdict: blocked ? "blocked" : warning ? "warning" : "pass"
  };
}

export function runDualLegExecutionSimulations(cycle: HedgeCycle): DualLegExecutionSimulationResult[] {
  return SCENARIOS.map((scenario) => simulateDualLegExecutionScenario(cycle, scenario));
}

export function summarizeDualLegExecutionSimulations(results: DualLegExecutionSimulationResult[]): { total: number; blocked: number; warnings: number; maxMismatchCost: number; verdict: "pass" | "warning" | "blocked" } {
  const blocked = results.filter((result) => result.verdict === "blocked").length;
  const warnings = results.filter((result) => result.verdict === "warning").length;
  return {
    total: results.length,
    blocked,
    warnings,
    maxMismatchCost: Math.max(0, ...results.map((result) => result.executionMismatchCost)),
    verdict: blocked > 0 ? "blocked" : warnings > 0 ? "warning" : "pass"
  };
}
