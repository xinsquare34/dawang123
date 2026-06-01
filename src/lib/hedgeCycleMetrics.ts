import type { HedgeCycle } from "./hedgeCycle.ts";

export interface HedgeCycleMetrics {
  hedgeCycleCount: number;
  closedCycleCount: number;
  winningCycleCount: number;
  losingCycleCount: number;
  breakevenCycleCount: number;
  hedgeCycleWinRate: number;
  hedgeCycleAvgWinNet: number;
  hedgeCycleAvgLossNet: number;
  hedgeCycleWinLossRatioNet: number | null;
  hedgeCycleProfitFactorGross: number | null;
  hedgeCycleProfitFactorNet: number | null;
  hedgeCycleExpectancyGross: number;
  hedgeCycleExpectancyNet: number;
  hedgeCycleMaxDrawdown: number;
  hedgeCycleCostDragPct: number;
  hedgeCycleRebateDependencyPct: number;
  hedgeCycleTurnoverToNetProfitRatio: number | null;
  verdict: "pass" | "warning" | "insufficient_data";
  warnings: string[];
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function safeRatio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / Math.abs(denominator);
}

function maxDrawdownFromReturns(values: number[]): number {
  let equity = 0;
  let peak = 0;
  let maxDrawdown = 0;
  for (const value of values) {
    equity += value;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, peak - equity);
  }
  return maxDrawdown;
}

export function computeHedgeCycleMetrics(cycles: HedgeCycle[]): HedgeCycleMetrics {
  const closed = cycles.filter((cycle) => cycle.cycleStatus === "closed" && cycle.cycleVerdict !== "invalid" && cycle.cycleVerdict !== "blocked");
  const wins = closed.filter((cycle) => cycle.hedgeCycleNetPnl > 0);
  const losses = closed.filter((cycle) => cycle.hedgeCycleNetPnl < 0);
  const breakeven = closed.filter((cycle) => cycle.hedgeCycleNetPnl === 0);
  const grossPositive = closed.filter((cycle) => cycle.hedgeCycleGrossPnl > 0).reduce((sum, cycle) => sum + cycle.hedgeCycleGrossPnl, 0);
  const grossNegative = closed.filter((cycle) => cycle.hedgeCycleGrossPnl < 0).reduce((sum, cycle) => sum + cycle.hedgeCycleGrossPnl, 0);
  const netPositive = wins.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const netNegative = losses.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const totalCost = closed.reduce((sum, cycle) => sum + cycle.totalFee + cycle.totalSlippage + cycle.totalFunding + cycle.executionMismatchCost, 0);
  const totalGrossAbs = closed.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0);
  const totalRebate = closed.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  const totalNetAbs = closed.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleNetPnl), 0);
  const turnover = closed.reduce((sum, cycle) => sum + cycle.grossExposure, 0);
  const winRate = closed.length === 0 ? 0 : wins.length / closed.length;
  const avgWinNet = average(wins.map((cycle) => cycle.hedgeCycleNetPnl));
  const avgLossNet = average(losses.map((cycle) => cycle.hedgeCycleNetPnl));
  const expectancyGross = closed.length === 0 ? 0 : average(closed.map((cycle) => cycle.hedgeCycleGrossPnl));
  const expectancyNet = winRate * avgWinNet - (1 - winRate) * Math.abs(avgLossNet);
  const warnings = [
    ...(closed.length === 0 ? ["no_closed_hedge_cycles"] : []),
    ...(losses.length === 0 && wins.length > 0 ? ["no_loss_denominator"] : []),
    ...(totalRebate / Math.max(1e-9, totalNetAbs) > 0.5 ? ["rebate_dependency_high"] : [])
  ];
  return {
    hedgeCycleCount: cycles.length,
    closedCycleCount: closed.length,
    winningCycleCount: wins.length,
    losingCycleCount: losses.length,
    breakevenCycleCount: breakeven.length,
    hedgeCycleWinRate: winRate,
    hedgeCycleAvgWinNet: avgWinNet,
    hedgeCycleAvgLossNet: avgLossNet,
    hedgeCycleWinLossRatioNet: safeRatio(avgWinNet, avgLossNet),
    hedgeCycleProfitFactorGross: safeRatio(grossPositive, grossNegative),
    hedgeCycleProfitFactorNet: safeRatio(netPositive, netNegative),
    hedgeCycleExpectancyGross: expectancyGross,
    hedgeCycleExpectancyNet: expectancyNet,
    hedgeCycleMaxDrawdown: maxDrawdownFromReturns(closed.map((cycle) => cycle.hedgeCycleNetPnl)),
    hedgeCycleCostDragPct: totalGrossAbs === 0 ? 0 : totalCost / totalGrossAbs,
    hedgeCycleRebateDependencyPct: totalNetAbs === 0 ? 0 : totalRebate / totalNetAbs,
    hedgeCycleTurnoverToNetProfitRatio: safeRatio(turnover, closed.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0)),
    verdict: closed.length === 0 ? "insufficient_data" : warnings.includes("rebate_dependency_high") ? "warning" : "pass",
    warnings
  };
}
