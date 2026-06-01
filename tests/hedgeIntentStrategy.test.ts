import test from "node:test";
import assert from "node:assert/strict";
import { blockUnsafeHedgeIntent, convertLegacySignalToHedgeIntent, generateHedgeIntent, validateHedgeIntent } from "../src/lib/hedgeIntentStrategy.ts";
import type { SignalRecord } from "../src/lib/signalRegistry.ts";

test("hedge intent generates paired hedge action", () => {
  const intent = generateHedgeIntent({ timestamp: 1, symbol: "BTC", timeframe: "5m", strategyFamily: "dual_account_hedge_vol_capture", action: "open_both_legs", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 5, expectedCombinedCost: 1, rebateDependencyEstimate: 0.1, executionMismatchRisk: "low", regime: "range", riskFlags: [] });
  assert.equal(intent.verdict, "pass");
});

test("hedge intent blocks high net exposure", () => {
  const intent = generateHedgeIntent({ timestamp: 1, symbol: "BTC", timeframe: "5m", strategyFamily: "dual_account_hedge_vol_capture", action: "open_both_legs", targetHedgeRatio: 1, targetNetExposurePct: 0.5, expectedCycleEdge: 5, expectedCombinedCost: 1, rebateDependencyEstimate: 0.1, executionMismatchRisk: "low", regime: "range", riskFlags: [] });
  assert.equal(validateHedgeIntent(intent).verdict, "blocked");
});

test("hedge intent converts legacy long signal to protected hedge intent", () => {
  const signal = { signalId: "s", createdAt: "", datasetId: "d", strategyVersionId: "v", strategyName: "s", symbol: "BTC", timeframe: "5m", timestamp: 1, barIndex: 1, regime: "trend_up", signalType: "long_candidate", featureSnapshot: {}, expectedEdge: 2, confidence: 0.5, costEstimate: 0.5, riskFlags: [], finalAction: "observe_only" } satisfies SignalRecord;
  assert.equal(convertLegacySignalToHedgeIntent(signal).action, "open_long_with_short_protection");
});

test("hedge intent can be manually blocked for research risk", () => {
  const intent = generateHedgeIntent({ timestamp: 1, symbol: "BTC", timeframe: "5m", strategyFamily: "dual_account_hedge_vol_capture", action: "open_both_legs", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 5, expectedCombinedCost: 1, rebateDependencyEstimate: 0.1, executionMismatchRisk: "low", regime: "range", riskFlags: [] });
  assert.equal(blockUnsafeHedgeIntent(intent, "failed_breakout").verdict, "blocked");
});

test("hedge intent downgrades edge below cost to observe only", () => {
  assert.equal(generateHedgeIntent({ timestamp: 1, symbol: "BTC", timeframe: "5m", strategyFamily: "dual_account_hedge_vol_capture", action: "open_both_legs", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 0.2, expectedCombinedCost: 1, rebateDependencyEstimate: 0.1, executionMismatchRisk: "low", regime: "range", riskFlags: [] }).verdict, "observe_only");
});
