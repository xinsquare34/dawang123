import test from "node:test";
import assert from "node:assert/strict";
import { evaluateFailedBreakoutHardBlocker } from "../src/lib/failedBreakoutHardBlockerV3.ts";

test("failed breakout v3 passes clean retest", () => {
  const report = evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 0, wickRejectionScore: 10, volumeContinuationScore: 90, retestHeld: true });
  assert.equal(report.verdict, "pass");
});

test("failed breakout v3 blocks close back inside range", () => {
  const report = evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 1, wickRejectionScore: 10, volumeContinuationScore: 90, retestHeld: true });
  assert.equal(report.verdict, "blocked");
});

test("failed breakout v3 blocks missing retest", () => {
  const report = evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 0, wickRejectionScore: 10, volumeContinuationScore: 90, retestHeld: false });
  assert.equal(report.noTradeDecision?.reason, "failed_breakout_risk");
});

test("failed breakout v3 waits on weak continuation", () => {
  const report = evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 0, wickRejectionScore: 20, volumeContinuationScore: 55, retestHeld: true });
  assert.equal(report.verdict, "wait_retest");
});

test("failed breakout v3 records reasons", () => {
  const report = evaluateFailedBreakoutHardBlocker({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", closeBackInsideBars: 0, wickRejectionScore: 80, volumeContinuationScore: 30, retestHeld: false });
  assert.equal(report.reasons.includes("wick_rejection_high"), true);
});
