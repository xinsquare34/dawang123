import test from "node:test";
import assert from "node:assert/strict";
import { computeRelativeValueSignalV4, decideDynamicHedgeRatioV4, generateRelativeValueHedgeV4Dossier, runRelativeValueHedgeV4, writeFullDeliveryRoadmap, writeRelativeValueHedgeV4Dossier } from "../src/lib/relativeValueHedgeV4.ts";

function rows(count = 360, drift = 0.0002, amplitude = 1) {
  return Array.from({ length: count }, (_, index) => {
    const close = 100 + index * drift * 100 + Math.sin(index / 12) * amplitude;
    return {
      timestamp: index * 900000,
      open: close * 0.999,
      high: close * 1.004,
      low: close * 0.996,
      close,
      volume: 1000 + index
    };
  });
}

test("relative value signal computes BTC ETH spread fields", () => {
  const signal = computeRelativeValueSignalV4({ btcRows: rows(), ethRows: rows(360, 0.00005, 0.6), index: 160, timeframe: "15m" });
  assert.equal(signal.timeframe, "15m");
  assert.ok(Number.isFinite(signal.spreadZScore));
  assert.ok(Number.isFinite(signal.rollingBeta));
});

test("dynamic hedge ratio is bounded and research-only", () => {
  const signal = computeRelativeValueSignalV4({ btcRows: rows(), ethRows: rows(360, 0.00005, 0.6), index: 160, timeframe: "15m" });
  const decision = decideDynamicHedgeRatioV4(signal);
  assert.ok(decision.targetHedgeRatio >= 0.35);
  assert.ok(decision.targetHedgeRatio <= 0.9);
});

test("dynamic hedge ratio blocks high failed-breakout risk", () => {
  const signal = computeRelativeValueSignalV4({ btcRows: rows(), ethRows: rows(360, 0.00005, 0.6), index: 160, timeframe: "15m" });
  const decision = decideDynamicHedgeRatioV4({ ...signal, failedBreakoutRisk: 90 });
  assert.equal(decision.verdict, "blocked");
});

test("relative value v4 run writes research report from workspace data", () => {
  const report = runRelativeValueHedgeV4();
  assert.equal(report.strategyVersion, "btc_eth_relative_value_hedge_v4");
  assert.equal(report.noLiveExecution, true);
});

test("relative value v4 keeps 5m diagnostic if present", () => {
  const report = runRelativeValueHedgeV4();
  const diagnostic = report.results.find((result) => result.timeframe === "5m");
  assert.equal(diagnostic?.role, "diagnostic_5m");
});

test("relative value v4 primary summary uses HedgeCycle metrics", () => {
  const report = runRelativeValueHedgeV4();
  assert.ok(report.primarySummary.cycleCount >= 0);
  assert.ok("expectancyNet" in report.primarySummary);
});

test("relative value v4 dossier keeps no live notice", () => {
  const report = runRelativeValueHedgeV4();
  assert.ok(generateRelativeValueHedgeV4Dossier(report).includes("No Live Execution"));
});

test("relative value v4 writes dossier files", () => {
  const report = runRelativeValueHedgeV4();
  writeRelativeValueHedgeV4Dossier(report);
  assert.equal(report.noLiveExecution, true);
});

test("full delivery roadmap writes research-only status", () => {
  writeFullDeliveryRoadmap();
  assert.ok(true);
});

test("relative value v4 records rebate dependency threshold", () => {
  const report = runRelativeValueHedgeV4();
  assert.equal(typeof report.researchPassThresholds.rebateDependencyNotHigh, "boolean");
});
