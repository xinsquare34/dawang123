import test from "node:test";
import assert from "node:assert/strict";
import { classifyRegimeQuality } from "../src/lib/regimeQualityClassifier.ts";

test("regime classifier allows high quality regimes", () => {
  const report = classifyRegimeQuality({ volatilityPct: 0.006, trendStrength: 0.9, rangeCompression: 0.6, breakoutQuality: 0.9, liquidityProxy: 0.9, failedBreakoutRisk: 0.1 });
  assert.equal(report.verdict, "tradable_high_quality");
});

test("regime classifier blocks failed breakout risk", () => {
  const report = classifyRegimeQuality({ volatilityPct: 0.006, trendStrength: 0.9, rangeCompression: 0.6, breakoutQuality: 0.9, liquidityProxy: 0.9, failedBreakoutRisk: 0.8 });
  assert.equal(report.verdict, "blocked");
});

test("regime classifier blocks poor liquidity proxy", () => {
  const report = classifyRegimeQuality({ volatilityPct: 0.006, trendStrength: 0.9, rangeCompression: 0.6, breakoutQuality: 0.9, liquidityProxy: 0.2, failedBreakoutRisk: 0.1 });
  assert.equal(report.reasons.includes("liquidity_proxy_bad"), true);
});

test("regime classifier observes low volatility", () => {
  const report = classifyRegimeQuality({ volatilityPct: 0.0005, trendStrength: 0.4, rangeCompression: 0.6, breakoutQuality: 0.4, liquidityProxy: 0.8, failedBreakoutRisk: 0.1 });
  assert.equal(report.verdict, "observe_only");
});

test("regime classifier records mismatch risk", () => {
  const report = classifyRegimeQuality({ volatilityPct: 0.05, trendStrength: 0.8, rangeCompression: 0.4, breakoutQuality: 0.7, liquidityProxy: 0.8, failedBreakoutRisk: 0.1, mismatchRisk: "high" });
  assert.equal(report.reasons.includes("volatility_too_high_with_mismatch"), true);
});
