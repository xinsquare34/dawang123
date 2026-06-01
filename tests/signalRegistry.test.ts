import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { attachOutcomeToSignal, computeSignalCostAdjustedOutcome, computeSignalHitRateByRegime, listSignalsByDataset, listSignalsByStrategy, recordSignal, summarizeSignalOutcomes } from "../src/lib/signalRegistry.ts";

function path(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-signals-")), "signals.json");
}

function baseSignal() {
  return { datasetId: "d1", strategyVersionId: "s1", strategyName: "S", symbol: "BTCUSDT", timeframe: "5m", timestamp: 1, barIndex: 1, regime: "trend_up", signalType: "long_candidate" as const, featureSnapshot: { ema20: 1 }, expectedEdge: 0.01, confidence: 0.6, costEstimate: 0.001, riskFlags: [], finalAction: "observe_only" as const };
}

test("signal registry records research signal", () => {
  const p = path();
  const signal = recordSignal(baseSignal(), p);
  assert.equal(listSignalsByStrategy("s1", p).length, 1);
  assert.equal(listSignalsByDataset("d1", p)[0]?.signalId, signal.signalId);
});

test("signal registry preserves rejected signals", () => {
  const p = path();
  recordSignal({ ...baseSignal(), signalType: "reject_signal", finalAction: "reject", riskFlags: ["fake_breakout"] }, p);
  assert.equal(listSignalsByStrategy("s1", p)[0]?.finalAction, "reject");
});

test("signal registry attaches outcomes", () => {
  const p = path();
  const signal = recordSignal(baseSignal(), p);
  const updated = attachOutcomeToSignal({ signalId: signal.signalId, actualOutcome: 0.02, path: p });
  assert.equal(updated.outcomeLabel, "positive");
});

test("signal summary computes hit rate", () => {
  const signals = [{ ...baseSignal(), outcomeLabel: "positive" as const }, { ...baseSignal(), outcomeLabel: "negative" as const }];
  assert.equal(summarizeSignalOutcomes(signals).hitRate, 0.5);
});

test("signal hit rate by regime groups outcomes", () => {
  const signals = [{ ...baseSignal(), regime: "trend_up", outcomeLabel: "positive" as const }, { ...baseSignal(), regime: "range", outcomeLabel: "negative" as const }];
  assert.equal(computeSignalHitRateByRegime(signals).trend_up, 1);
});

test("signal cost adjusted outcome subtracts cost estimate", () => {
  assert.ok(Math.abs(Number(computeSignalCostAdjustedOutcome({ ...baseSignal(), actualOutcome: 0.01 })) - 0.009) < 1e-12);
});
