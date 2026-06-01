import test from "node:test";
import assert from "node:assert/strict";
import { auditMultiTimeframeConsistency } from "../src/lib/multiTimeframeConsistency.ts";

test("multi timeframe consistency needs more than one timeframe", () => {
  const report = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "BTCUSDT", results: [{ timeframe: "5m", netReturnAfterCost: 0.02, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" }] });
  assert.equal(report.verdict, "needs_more_data");
});

test("multi timeframe consistency passes aligned results", () => {
  const report = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "BTCUSDT", results: [
    { timeframe: "5m", netReturnAfterCost: 0.02, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" },
    { timeframe: "15m", netReturnAfterCost: 0.015, maxDrawdown: 0.06, tradeCount: 20, verdict: "pass" },
    { timeframe: "1h", netReturnAfterCost: 0.01, maxDrawdown: 0.04, tradeCount: 12, verdict: "pass" }
  ] });
  assert.equal(report.verdict, "pass");
});

test("multi timeframe consistency warns on conflicts", () => {
  const report = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "BTCUSDT", results: [
    { timeframe: "5m", netReturnAfterCost: 0.02, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" },
    { timeframe: "15m", netReturnAfterCost: -0.02, maxDrawdown: 0.08, tradeCount: 20, verdict: "warning" }
  ] });
  assert.equal(report.verdict, "warning");
  assert.ok(report.conflictWarnings.includes("timeframe_return_conflict"));
});

test("multi timeframe consistency flags short timeframe only risk", () => {
  const report = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "BTCUSDT", results: [
    { timeframe: "1m", netReturnAfterCost: 0.02, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" },
    { timeframe: "5m", netReturnAfterCost: 0.03, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" }
  ] });
  assert.equal(report.verdict, "high_noise_risk");
});
