import type { HedgeCycle } from "./hedgeCycle.ts";

export interface HedgeCycleExitConfig {
  longLegStopLossPct: number;
  longLegTakeProfitPct: number;
  shortLegStopLossPct: number;
  shortLegTakeProfitPct: number;
  hedgeCycleNetStopLossPct: number;
  hedgeCycleNetTakeProfitPct: number;
  hedgeCycleMaxDrawdownStopPct: number;
  hedgeCycleProfitLockPct: number;
  maxNetExposurePct: number;
  maxHedgeRatioDeviation: number;
  hedgeRatioBreakStop: boolean;
  oneLegFailureStop: boolean;
  partialFillMismatchStop: boolean;
  mismatchTimeoutBars: number;
  oneLegExitFailureStop: boolean;
  emergencyCloseBothLegsSimulated: boolean;
}

export interface HedgeCycleExitDecision {
  action: "hold" | "close_cycle_simulated" | "block_cycle";
  reasons: string[];
  priority: "low" | "medium" | "high";
}

export function evaluateLegExit(pnlPct: number, stopLossPct: number, takeProfitPct: number, label: string): HedgeCycleExitDecision {
  if (pnlPct <= -Math.abs(stopLossPct)) return { action: "close_cycle_simulated", reasons: [`${label}_stop_loss_hit`], priority: "medium" };
  if (pnlPct >= Math.abs(takeProfitPct)) return { action: "close_cycle_simulated", reasons: [`${label}_take_profit_hit`], priority: "low" };
  return { action: "hold", reasons: [], priority: "low" };
}

export function evaluateExposureExit(cycle: HedgeCycle, config: HedgeCycleExitConfig): HedgeCycleExitDecision {
  const reasons = [
    ...(cycle.netExposurePct > config.maxNetExposurePct ? ["net_exposure_stop"] : []),
    ...(Math.abs(1 - cycle.hedgeRatio) > config.maxHedgeRatioDeviation && config.hedgeRatioBreakStop ? ["hedge_ratio_break_stop"] : [])
  ];
  return { action: reasons.length > 0 ? "block_cycle" : "hold", reasons, priority: reasons.length > 0 ? "high" : "low" };
}

export function evaluateMismatchExit(input: { oneLegMissing: boolean; partialMismatch: boolean; mismatchBars: number; oneLegExitFailed: boolean }, config: HedgeCycleExitConfig): HedgeCycleExitDecision {
  const reasons = [
    ...(input.oneLegMissing && config.oneLegFailureStop ? ["one_leg_failure_stop"] : []),
    ...(input.partialMismatch && config.partialFillMismatchStop ? ["partial_fill_mismatch_stop"] : []),
    ...(input.mismatchBars > config.mismatchTimeoutBars ? ["mismatch_timeout_stop"] : []),
    ...(input.oneLegExitFailed && config.oneLegExitFailureStop ? ["one_leg_exit_failure_stop"] : [])
  ];
  return { action: reasons.length > 0 ? "block_cycle" : "hold", reasons, priority: reasons.length > 0 ? "high" : "low" };
}

export function evaluateHedgeCycleExit(cycle: HedgeCycle, config: HedgeCycleExitConfig): HedgeCycleExitDecision {
  if (!cycle.longLeg || !cycle.shortLeg) return { action: "block_cycle", reasons: ["one_leg_missing"], priority: "high" };
  const cyclePnlPct = cycle.grossExposure === 0 ? 0 : cycle.hedgeCycleNetPnl / cycle.grossExposure;
  if (cyclePnlPct <= -Math.abs(config.hedgeCycleNetStopLossPct)) return { action: "block_cycle", reasons: ["hedge_cycle_net_stop_loss"], priority: "high" };
  if (cyclePnlPct >= Math.abs(config.hedgeCycleNetTakeProfitPct)) return { action: "close_cycle_simulated", reasons: ["hedge_cycle_net_take_profit"], priority: "medium" };
  return { action: "hold", reasons: [], priority: "low" };
}

export function combineExitDecisions(decisions: HedgeCycleExitDecision[]): HedgeCycleExitDecision {
  const reasons = decisions.flatMap((decision) => decision.reasons);
  if (decisions.some((decision) => decision.action === "block_cycle")) return { action: "block_cycle", reasons, priority: "high" };
  if (decisions.some((decision) => decision.action === "close_cycle_simulated")) return { action: "close_cycle_simulated", reasons, priority: "medium" };
  return { action: "hold", reasons, priority: "low" };
}
