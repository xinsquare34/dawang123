import type { HedgeCycle } from "./hedgeCycle.ts";

export interface LossTailReductionReport {
  cycleCount: number;
  tailLossCount: number;
  worstLoss: number;
  medianLossAbs: number;
  lossTailShare: number;
  verdict: "pass" | "warning" | "reject" | "insufficient_data";
  recommendedExitRules: string[];
}

export function runLossTailReductionLab(cycles: HedgeCycle[]): LossTailReductionReport {
  const losses = cycles.map((cycle) => cycle.hedgeCycleNetPnl).filter((value) => value < 0).sort((a, b) => a - b);
  if (cycles.length === 0) return { cycleCount: 0, tailLossCount: 0, worstLoss: 0, medianLossAbs: 0, lossTailShare: 0, verdict: "insufficient_data", recommendedExitRules: ["collect_more_hedge_cycles"] };
  const medianLossAbs = losses.length === 0 ? 0 : Math.abs(losses[Math.floor(losses.length / 2)]!);
  const worstLoss = losses[0] ?? 0;
  const tailLossCount = medianLossAbs === 0 ? 0 : losses.filter((loss) => Math.abs(loss) > medianLossAbs * 2).length;
  const lossTailShare = losses.length === 0 ? 0 : tailLossCount / losses.length;
  const verdict: LossTailReductionReport["verdict"] = lossTailShare > 0.35 ? "reject" : lossTailShare > 0.15 ? "warning" : "pass";
  const recommendedExitRules = [
    ...(tailLossCount > 0 ? ["hedgeCycleNetLossCut", "noProgressCycleExit"] : []),
    ...(worstLoss < -medianLossAbs * 3 ? ["profitLockBeforeTailLoss"] : [])
  ];
  return { cycleCount: cycles.length, tailLossCount, worstLoss, medianLossAbs, lossTailShare, verdict, recommendedExitRules };
}
