import type { HedgeCycle } from "./hedgeCycle.ts";

export interface ProfitFactorRepairReport {
  cycleCount: number;
  profitFactorNet: number | null;
  avgWin: number;
  avgLossAbs: number;
  targetProfitFactor: number;
  verdict: "pass" | "warning" | "reject" | "insufficient_data";
  recommendations: string[];
}

export function runProfitFactorRepairLab(cycles: HedgeCycle[], targetProfitFactor = 1.2): ProfitFactorRepairReport {
  const wins = cycles.filter((cycle) => cycle.hedgeCycleNetPnl > 0);
  const losses = cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0);
  const positive = wins.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const negative = Math.abs(losses.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0));
  const profitFactorNet = negative === 0 ? (positive > 0 ? null : 0) : positive / negative;
  const avgWin = wins.length === 0 ? 0 : positive / wins.length;
  const avgLossAbs = losses.length === 0 ? 0 : negative / losses.length;
  const verdict: ProfitFactorRepairReport["verdict"] = cycles.length === 0 ? "insufficient_data" : profitFactorNet === null || profitFactorNet >= targetProfitFactor ? "pass" : profitFactorNet >= 1 ? "warning" : "reject";
  const recommendations = [
    ...(avgLossAbs > avgWin ? ["tighten_loss_tail_cut"] : []),
    ...(profitFactorNet !== null && profitFactorNet < targetProfitFactor ? ["increase_takeprofit_to_loss_ratio"] : []),
    ...(cycles.length < 20 ? ["sample_size_low"] : [])
  ];
  return { cycleCount: cycles.length, profitFactorNet, avgWin, avgLossAbs, targetProfitFactor, verdict, recommendations };
}
