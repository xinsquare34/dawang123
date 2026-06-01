import test from "node:test";
import assert from "node:assert/strict";
import { chooseHedgeCycleExitV4 } from "../src/lib/hedgeCycleExitV4.ts";

function rows(closes: number[]) {
  return closes.map((close, index) => ({ timestamp: index, open: close, high: close * 1.002, low: close * 0.998, close, volume: 1000 }));
}

test("exit v4 takes profit", () => {
  assert.equal(chooseHedgeCycleExitV4({ rows: rows([100, 101]), entryIndex: 0, direction: "long", maxHoldBars: 1 }).exitReason, "profit_factor_repair_takeprofit");
});

test("exit v4 cuts loss tail", () => {
  assert.equal(chooseHedgeCycleExitV4({ rows: rows([100, 99.7]), entryIndex: 0, direction: "long", maxHoldBars: 1 }).exitReason, "loss_tail_cut");
});

test("exit v4 exits no progress", () => {
  assert.equal(chooseHedgeCycleExitV4({ rows: rows(Array.from({ length: 10 }, () => 100)), entryIndex: 0, direction: "long", maxHoldBars: 9, noProgressBars: 4 }).exitReason, "no_progress_exit");
});

test("exit v4 time stops", () => {
  const decision = chooseHedgeCycleExitV4({ rows: rows([100, 100.1, 100.2]), entryIndex: 0, direction: "long", maxHoldBars: 2, noProgressBars: 9 });
  assert.equal(decision.exitReason, "time_stop");
});

test("exit v4 handles short direction", () => {
  assert.equal(chooseHedgeCycleExitV4({ rows: rows([100, 99]), entryIndex: 0, direction: "short", maxHoldBars: 1 }).exitReason, "profit_factor_repair_takeprofit");
});
