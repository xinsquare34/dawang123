import test from "node:test";
import assert from "node:assert/strict";
import { generateHighQualityHedgeIntentV3 } from "../src/lib/highQualityHedgeIntentV3.ts";
import { classifyRegimeQuality } from "../src/lib/regimeQualityClassifier.ts";
import { evaluateNoRebateSurvival } from "../src/lib/noRebateSurvivalGate.ts";
import { evaluateMinimumEdge } from "../src/lib/minimumEdgeGate.ts";
import { evaluateFailedBreakoutHardBlocker } from "../src/lib/failedBreakoutHardBlockerV3.ts";

function base() {
  return {
    regimeQuality: classifyRegimeQuality({ volatilityPct: 0.006, trendStrength: 0.9, rangeCompression: 0.6, breakoutQuality: 0.95, liquidityProxy: 0.95, failedBreakoutRisk: 0.1 }),
    noRebateSurvival: evaluateNoRebateSurvival({ expectedGrossEdge: 10, expectedFee: 2, expectedSlippage: 1 }),
    minimumEdge: evaluateMinimumEdge({ expectedCycleMovePct: 0.004, estimatedTotalCostPct: 0.001 }),
    failedBreakout: evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 0, wickRejectionScore: 10, volumeContinuationScore: 90, retestHeld: true })
  };
}

test("high quality intent opens balanced hedge", () => {
  const b = base();
  const intent = generateHighQualityHedgeIntentV3({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", ...b, mismatchRisk: "low" });
  assert.equal(intent.action, "open_balanced_hedge");
});

test("high quality intent blocks rebate dependency", () => {
  const b = base();
  const intent = generateHighQualityHedgeIntentV3({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", ...b, noRebateSurvival: evaluateNoRebateSurvival({ expectedGrossEdge: 4.8, expectedFee: 5, expectedSlippage: 0.1 }), mismatchRisk: "low" });
  assert.equal(intent.action, "blocked");
});

test("high quality intent waits retest on failed-breakout wait state", () => {
  const b = base();
  const intent = generateHighQualityHedgeIntentV3({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", ...b, failedBreakout: evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 0, wickRejectionScore: 10, volumeContinuationScore: 55, retestHeld: true }), mismatchRisk: "low" });
  assert.equal(intent.action, "wait_retest");
});

test("high quality intent blocks high mismatch", () => {
  const b = base();
  const intent = generateHighQualityHedgeIntentV3({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", ...b, mismatchRisk: "high" });
  assert.equal(intent.reasons.includes("mismatch_risk_high"), true);
});

test("high quality intent calculates net exposure", () => {
  const b = base();
  const intent = generateHighQualityHedgeIntentV3({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", ...b, mismatchRisk: "low", targetHedgeRatio: 0.9 });
  assert.ok(intent.targetNetExposurePct > 0);
});
