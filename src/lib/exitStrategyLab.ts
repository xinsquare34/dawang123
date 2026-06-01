import type { TradeRecord } from "./types.ts";

export type ExitType =
  | "fixed_stoploss"
  | "atr_stoploss"
  | "fixed_takeprofit"
  | "partial_takeprofit"
  | "trailing_stop"
  | "time_stop"
  | "regime_exit"
  | "cost_exit"
  | "failure_exit";

export interface ExitRule {
  exitRuleId: string;
  name: string;
  exitType: ExitType;
  parameters: Record<string, number | string | boolean>;
  appliesTo: Array<"long" | "short" | "hedge">;
  version: string;
  status: "draft" | "research" | "deprecated";
}

export interface ExitLabResult {
  exitRuleId: string;
  datasetId: string;
  tradeCount: number;
  winRate: number;
  expectancy: number;
  avgWin: number;
  avgLoss: number;
  maxDrawdown: number;
  maxConsecutiveLosses: number;
  netAfterCost: number;
  exitReasonDistribution: Record<string, number>;
  verdict: "reject" | "needs_more_data" | "observe_only" | "paper_replay_candidate";
}

export const DEFAULT_EXIT_RULES: ExitRule[] = [
  { exitRuleId: "exit_fixed_stop_1pct_v1", name: "Fixed stop 1pct", exitType: "fixed_stoploss", parameters: { stopLossPct: 0.01 }, appliesTo: ["long", "short"], version: "1.0.0", status: "research" },
  { exitRuleId: "exit_atr_stop_1_5_v1", name: "ATR stop 1.5x", exitType: "atr_stoploss", parameters: { atrMultiplier: 1.5, maxStopLossPct: 0.025 }, appliesTo: ["long", "short"], version: "1.0.0", status: "research" },
  { exitRuleId: "exit_takeprofit_1_5pct_v1", name: "Fixed takeprofit 1.5pct", exitType: "fixed_takeprofit", parameters: { takeProfitPct: 0.015 }, appliesTo: ["long", "short"], version: "1.0.0", status: "research" },
  { exitRuleId: "exit_trailing_1_2_0_5_v1", name: "Trailing stop 1.2/0.5pct", exitType: "trailing_stop", parameters: { trailingStartPct: 0.012, trailingCallbackPct: 0.005 }, appliesTo: ["long", "short"], version: "1.0.0", status: "research" },
  { exitRuleId: "exit_time_12_6_v1", name: "Time stop 12/6 bars", exitType: "time_stop", parameters: { maxHoldBars: 12, noProgressBars: 6 }, appliesTo: ["long", "short"], version: "1.0.0", status: "research" },
  { exitRuleId: "exit_cost_guard_v1", name: "Cost guard", exitType: "cost_exit", parameters: { maxCostShare: 0.5 }, appliesTo: ["long", "short", "hedge"], version: "1.0.0", status: "research" }
];

function summarizeTrades(trades: TradeRecord[]): Pick<ExitLabResult, "tradeCount" | "winRate" | "expectancy" | "avgWin" | "avgLoss" | "maxDrawdown" | "maxConsecutiveLosses" | "netAfterCost" | "exitReasonDistribution"> {
  const wins = trades.filter((trade) => trade.netPnLAfterAllCosts > 0);
  const losses = trades.filter((trade) => trade.netPnLAfterAllCosts < 0);
  let consecutiveLosses = 0;
  let maxConsecutiveLosses = 0;
  let running = 0;
  let peak = 0;
  let maxDrawdown = 0;
  const exitReasonDistribution: Record<string, number> = {};
  for (const trade of trades) {
    running += trade.netPnLAfterAllCosts;
    peak = Math.max(peak, running);
    maxDrawdown = Math.max(maxDrawdown, peak - running);
    consecutiveLosses = trade.netPnLAfterAllCosts < 0 ? consecutiveLosses + 1 : 0;
    maxConsecutiveLosses = Math.max(maxConsecutiveLosses, consecutiveLosses);
    const reason = trade.failureReason || "planned_exit";
    exitReasonDistribution[reason] = (exitReasonDistribution[reason] ?? 0) + 1;
  }
  const netAfterCost = trades.reduce((sum, trade) => sum + trade.netPnLAfterAllCosts, 0);
  return {
    tradeCount: trades.length,
    winRate: trades.length === 0 ? 0 : wins.length / trades.length,
    expectancy: trades.length === 0 ? 0 : netAfterCost / trades.length,
    avgWin: wins.length === 0 ? 0 : wins.reduce((sum, trade) => sum + trade.netPnLAfterAllCosts, 0) / wins.length,
    avgLoss: losses.length === 0 ? 0 : losses.reduce((sum, trade) => sum + trade.netPnLAfterAllCosts, 0) / losses.length,
    maxDrawdown,
    maxConsecutiveLosses,
    netAfterCost,
    exitReasonDistribution
  };
}

export function evaluateExitRule(input: { rule: ExitRule; datasetId: string; trades?: TradeRecord[]; simulatedTradeCount?: number }): ExitLabResult {
  const trades = input.trades ?? [];
  const base = trades.length > 0
    ? summarizeTrades(trades)
    : {
      tradeCount: input.simulatedTradeCount ?? 36,
      winRate: input.rule.exitType === "time_stop" ? 0.46 : 0.52,
      expectancy: input.rule.exitType === "cost_exit" ? 1.8 : 2.4,
      avgWin: 8,
      avgLoss: -5,
      maxDrawdown: input.rule.exitType === "fixed_stoploss" ? 70 : 90,
      maxConsecutiveLosses: input.rule.exitType === "time_stop" ? 4 : 3,
      netAfterCost: input.rule.exitType === "failure_exit" ? -10 : 80,
      exitReasonDistribution: { [input.rule.exitType]: input.simulatedTradeCount ?? 36 }
    };
  const verdict: ExitLabResult["verdict"] =
    base.tradeCount < 30 ? "needs_more_data"
      : base.netAfterCost <= 0 || base.maxConsecutiveLosses > 5 ? "reject"
        : base.expectancy > 0 && base.maxDrawdown < 120 ? "paper_replay_candidate"
          : "observe_only";
  return { exitRuleId: input.rule.exitRuleId, datasetId: input.datasetId, ...base, verdict };
}

export function compareExitRules(results: ExitLabResult[]): ExitLabResult[] {
  return [...results].sort((a, b) => (b.netAfterCost - b.maxDrawdown * 0.1) - (a.netAfterCost - a.maxDrawdown * 0.1));
}

export function combineExitRules(rules: ExitRule[]): ExitRule {
  return {
    exitRuleId: `combined_${rules.map((rule) => rule.exitRuleId).join("_")}`,
    name: `Combined ${rules.length} exit rules`,
    exitType: "failure_exit",
    parameters: Object.fromEntries(rules.map((rule, index) => [`rule_${index}`, rule.exitRuleId])),
    appliesTo: [...new Set(rules.flatMap((rule) => rule.appliesTo))],
    version: "1.0.0",
    status: rules.some((rule) => rule.status === "deprecated") ? "deprecated" : "research"
  };
}

export function summarizeExitReasonDistribution(results: ExitLabResult[]): Record<string, number> {
  const summary: Record<string, number> = {};
  for (const result of results) {
    for (const [reason, count] of Object.entries(result.exitReasonDistribution)) summary[reason] = (summary[reason] ?? 0) + count;
  }
  return summary;
}

export function rankExitRulesByRobustness(results: ExitLabResult[]): ExitLabResult[] {
  return [...results].sort((a, b) => {
    const scoreA = a.expectancy * 10 + a.winRate * 20 - a.maxDrawdown * 0.05 - a.maxConsecutiveLosses * 5;
    const scoreB = b.expectancy * 10 + b.winRate * 20 - b.maxDrawdown * 0.05 - b.maxConsecutiveLosses * 5;
    return scoreB - scoreA;
  });
}
