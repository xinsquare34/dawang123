import type { OHLCVBar, PerformanceReport, Side } from "./types.ts";

export type ReplayEventType = "entry" | "exit" | "stop_loss" | "take_profit" | "trailing_stop" | "time_stop" | "blocked";

export interface ReplayPoint {
  timestamp: number;
  close: number;
  equity: number;
  drawdown: number;
  positionSide: Side | "flat";
  virtualAccount: string;
  eventType: ReplayEventType;
  reason: string;
}

function eventTypeFromReason(reason: string): ReplayEventType {
  if (reason === "takeprofit") return "take_profit";
  if (reason === "time_stop") return "time_stop";
  if (reason === "stoploss_or_trailing_stop") return "trailing_stop";
  return "exit";
}

export function buildReplaySeries(bars: OHLCVBar[], report: PerformanceReport): ReplayPoint[] {
  if (report.safety.blocked) {
    const first = bars[0];
    return first
      ? [{
          timestamp: first.timestamp,
          close: first.close,
          equity: report.equityCurve[0] ?? 0,
          drawdown: report.drawdownCurve[0] ?? 0,
          positionSide: "flat",
          virtualAccount: "system",
          eventType: "blocked",
          reason: "safety_boundary_blocked"
        }]
      : [];
  }

  const points: ReplayPoint[] = [];
  for (const trade of report.tradeJournal) {
    const entryBar = bars[trade.entryBar];
    const exitBar = bars[trade.exitBar];
    if (entryBar) {
      points.push({
        timestamp: entryBar.timestamp,
        close: entryBar.close,
        equity: report.equityCurve[trade.entryBar] ?? report.equityCurve.at(-1) ?? 0,
        drawdown: report.drawdownCurve[trade.entryBar] ?? 0,
        positionSide: trade.side,
        virtualAccount: trade.accountId,
        eventType: "entry",
        reason: "simulated_entry"
      });
    }
    if (exitBar) {
      points.push({
        timestamp: exitBar.timestamp,
        close: exitBar.close,
        equity: report.equityCurve[trade.exitBar] ?? report.equityCurve.at(-1) ?? 0,
        drawdown: report.drawdownCurve[trade.exitBar] ?? 0,
        positionSide: "flat",
        virtualAccount: trade.accountId,
        eventType: eventTypeFromReason(trade.failureReason),
        reason: trade.failureReason
      });
    }
  }
  return points.sort((a, b) => a.timestamp - b.timestamp);
}
