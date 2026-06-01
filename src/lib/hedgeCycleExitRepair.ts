import type { HedgeCycle } from "./hedgeCycle.ts";

export interface HedgeCycleExitRepairDecision {
  cycleId: string;
  failedBreakoutQuickExit: boolean;
  hedgeCycleNetLossCut: boolean;
  profitLockAfterCombinedGain: boolean;
  rebalanceBeforeStop: boolean;
  mismatchTimeoutExit: boolean;
  exposureBreachExit: boolean;
  lowEdgeTimeStop: boolean;
  noProgressCycleExit: boolean;
  action: "hold" | "rebalance_simulated" | "reduce_trend_leg_simulated" | "close_both_simulated" | "blocked";
  priority: number;
  reasons: string[];
}

export function evaluateHedgeCycleExitRepair(input: {
  cycle: HedgeCycle;
  failedBreakoutRiskScore: number;
  maxLossPct?: number;
  profitLockPct?: number;
  mismatchBars?: number;
  maxMismatchBars?: number;
  noProgressBars?: number;
  maxNoProgressBars?: number;
}): HedgeCycleExitRepairDecision {
  const gross = Math.max(1, input.cycle.grossExposure);
  const netPct = input.cycle.hedgeCycleNetPnl / gross;
  const failedBreakoutQuickExit = input.failedBreakoutRiskScore >= 45;
  const hedgeCycleNetLossCut = netPct < -(input.maxLossPct ?? 0.0015);
  const profitLockAfterCombinedGain = netPct > (input.profitLockPct ?? 0.002);
  const rebalanceBeforeStop = input.cycle.netExposurePct > 0.15 && input.cycle.netExposurePct <= 0.25;
  const mismatchTimeoutExit = (input.mismatchBars ?? 0) > (input.maxMismatchBars ?? 2);
  const exposureBreachExit = input.cycle.netExposurePct > 0.25;
  const lowEdgeTimeStop = (input.noProgressBars ?? 0) > (input.maxNoProgressBars ?? 8);
  const noProgressCycleExit = lowEdgeTimeStop && Math.abs(netPct) < 0.0005;
  const reasons = [
    ...(failedBreakoutQuickExit ? ["failed_breakout_quick_exit"] : []),
    ...(hedgeCycleNetLossCut ? ["hedge_cycle_net_loss_cut"] : []),
    ...(profitLockAfterCombinedGain ? ["profit_lock_after_combined_gain"] : []),
    ...(rebalanceBeforeStop ? ["rebalance_before_stop"] : []),
    ...(mismatchTimeoutExit ? ["mismatch_timeout_exit"] : []),
    ...(exposureBreachExit ? ["exposure_breach_exit"] : []),
    ...(lowEdgeTimeStop ? ["low_edge_time_stop"] : []),
    ...(noProgressCycleExit ? ["no_progress_cycle_exit"] : [])
  ];
  const action: HedgeCycleExitRepairDecision["action"] =
    exposureBreachExit || mismatchTimeoutExit ? "close_both_simulated"
      : failedBreakoutQuickExit || hedgeCycleNetLossCut ? "reduce_trend_leg_simulated"
        : rebalanceBeforeStop ? "rebalance_simulated"
          : noProgressCycleExit || profitLockAfterCombinedGain ? "close_both_simulated"
            : "hold";
  return { cycleId: input.cycle.cycleId, failedBreakoutQuickExit, hedgeCycleNetLossCut, profitLockAfterCombinedGain, rebalanceBeforeStop, mismatchTimeoutExit, exposureBreachExit, lowEdgeTimeStop, noProgressCycleExit, action, priority: reasons.length, reasons };
}
