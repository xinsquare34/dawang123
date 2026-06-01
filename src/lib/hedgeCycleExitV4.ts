import type { OHLCVBar } from "./types.ts";

export interface HedgeCycleExitV4Decision {
  exitIndex: number;
  exitReason: "profit_factor_repair_takeprofit" | "loss_tail_cut" | "time_stop" | "no_progress_exit";
  expectedMovePct: number;
  realizedMovePct: number;
  verdict: "pass" | "warning";
}

export function chooseHedgeCycleExitV4(input: { rows: OHLCVBar[]; entryIndex: number; direction: "long" | "short"; maxHoldBars: number; takeProfitPct?: number; stopLossPct?: number; noProgressBars?: number }): HedgeCycleExitV4Decision {
  const entry = input.rows[input.entryIndex]!;
  const takeProfitPct = input.takeProfitPct ?? 0.006;
  const stopLossPct = input.stopLossPct ?? 0.0012;
  const noProgressBars = input.noProgressBars ?? 8;
  const maxIndex = Math.min(input.rows.length - 1, input.entryIndex + input.maxHoldBars);
  let lastMove = 0;
  for (let index = input.entryIndex + 1; index <= maxIndex; index += 1) {
    const row = input.rows[index]!;
    const move = input.direction === "long" ? (row.close - entry.close) / entry.close : (entry.close - row.close) / entry.close;
    lastMove = move;
    if (move >= takeProfitPct) return { exitIndex: index, exitReason: "profit_factor_repair_takeprofit", expectedMovePct: takeProfitPct, realizedMovePct: move, verdict: "pass" };
    if (move <= -stopLossPct) return { exitIndex: index, exitReason: "loss_tail_cut", expectedMovePct: takeProfitPct, realizedMovePct: move, verdict: "warning" };
    if (index - input.entryIndex >= noProgressBars && Math.abs(move) < stopLossPct * 0.4) return { exitIndex: index, exitReason: "no_progress_exit", expectedMovePct: takeProfitPct, realizedMovePct: move, verdict: "warning" };
  }
  return { exitIndex: maxIndex, exitReason: "time_stop", expectedMovePct: takeProfitPct, realizedMovePct: lastMove, verdict: "warning" };
}
