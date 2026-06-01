import type { TradeRecord } from "./types.ts";

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function std(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1));
}

export function equityToDrawdown(equityCurve: number[]): number[] {
  let peak = equityCurve[0] ?? 0;
  return equityCurve.map((equity) => {
    peak = Math.max(peak, equity);
    return peak <= 0 ? 0 : (peak - equity) / peak;
  });
}

export function maxConsecutiveLosses(trades: TradeRecord[]): number {
  let maxLosses = 0;
  let current = 0;
  for (const trade of trades) {
    if (trade.netPnLAfterAllCosts < 0) current += 1;
    else current = 0;
    maxLosses = Math.max(maxLosses, current);
  }
  return maxLosses;
}

export function sharpeFromReturns(returns: number[]): number {
  const sigma = std(returns);
  return sigma === 0 ? 0 : (mean(returns) / sigma) * Math.sqrt(Math.max(1, returns.length));
}

export function sortinoFromReturns(returns: number[]): number {
  const downside = returns.filter((value) => value < 0);
  const sigma = std(downside);
  return sigma === 0 ? 0 : (mean(returns) / sigma) * Math.sqrt(Math.max(1, returns.length));
}

export function tradeStats(trades: TradeRecord[]): {
  winRate: number;
  profitFactor: number;
  expectancy: number;
  avgHoldBars: number;
  avgWin: number;
  avgLoss: number;
  maxConsecutiveLosses: number;
} {
  const wins = trades.filter((trade) => trade.netPnLAfterAllCosts > 0);
  const losses = trades.filter((trade) => trade.netPnLAfterAllCosts < 0);
  const grossWins = wins.reduce((sum, trade) => sum + trade.netPnLAfterAllCosts, 0);
  const grossLosses = Math.abs(losses.reduce((sum, trade) => sum + trade.netPnLAfterAllCosts, 0));
  return {
    winRate: trades.length === 0 ? 0 : wins.length / trades.length,
    profitFactor: grossLosses === 0 ? (grossWins > 0 ? Number.POSITIVE_INFINITY : 0) : grossWins / grossLosses,
    expectancy: mean(trades.map((trade) => trade.netPnLAfterAllCosts)),
    avgHoldBars: mean(trades.map((trade) => trade.exitBar - trade.entryBar)),
    avgWin: mean(wins.map((trade) => trade.netPnLAfterAllCosts)),
    avgLoss: mean(losses.map((trade) => trade.netPnLAfterAllCosts)),
    maxConsecutiveLosses: maxConsecutiveLosses(trades)
  };
}

export function returnsFromEquity(equityCurve: number[]): number[] {
  const returns: number[] = [];
  for (let index = 1; index < equityCurve.length; index += 1) {
    const previous = equityCurve[index - 1];
    const current = equityCurve[index];
    if (previous && current !== undefined) returns.push((current - previous) / previous);
  }
  return returns;
}
