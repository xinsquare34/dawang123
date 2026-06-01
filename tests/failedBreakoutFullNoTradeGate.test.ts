import test from "node:test";
import assert from "node:assert/strict";
import { evaluateFailedBreakoutFullNoTrade } from "../src/lib/failedBreakoutFullNoTradeGate.ts";

test("failed breakout full gate passes clean setup", () => {
  assert.equal(evaluateFailedBreakoutFullNoTrade({ timestamp: 1, symbol: "BTCUSDT", timeframe: "15m", failedBreakoutRiskScore: 10, closeBackInsideBars: 0, wickRejectionScore: 10, retestHeld: true }).verdict, "pass");
});

test("failed breakout full gate blocks close back inside", () => {
  assert.equal(evaluateFailedBreakoutFullNoTrade({ timestamp: 1, symbol: "BTCUSDT", timeframe: "15m", failedBreakoutRiskScore: 80, closeBackInsideBars: 1, wickRejectionScore: 10, retestHeld: true }).verdict, "blocked");
});

test("failed breakout full gate routes high risk to no-trade", () => {
  assert.equal(evaluateFailedBreakoutFullNoTrade({ timestamp: 1, symbol: "BTCUSDT", timeframe: "15m", failedBreakoutRiskScore: 60, closeBackInsideBars: 0, wickRejectionScore: 20, retestHeld: true }).verdict, "no_trade");
});

test("failed breakout full gate records no-trade reason", () => {
  const report = evaluateFailedBreakoutFullNoTrade({ timestamp: 1, symbol: "BTCUSDT", timeframe: "15m", failedBreakoutRiskScore: 60, closeBackInsideBars: 0, wickRejectionScore: 20, retestHeld: true });
  assert.equal(report.noTradeDecision?.reason, "failed_breakout_risk");
});

test("failed breakout full gate records retest reason", () => {
  assert.equal(evaluateFailedBreakoutFullNoTrade({ timestamp: 1, symbol: "BTCUSDT", timeframe: "15m", failedBreakoutRiskScore: 20, closeBackInsideBars: 0, wickRejectionScore: 20, retestHeld: false }).reasons.includes("retest_not_held"), true);
});
