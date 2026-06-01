import test from "node:test";
import assert from "node:assert/strict";
import { runBacktestFromOhlcv } from "../src/lib/backtest.ts";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { buildReplaySeries } from "../src/lib/replaySeries.ts";

test("replay series converts trade journal to front-end points", () => {
  const bars = loadDatasetBars("trend_up_5m");
  const report = runBacktestFromOhlcv(bars, { strategyId: "trend_momentum" });
  const series = buildReplaySeries(bars, report);
  assert.ok(Array.isArray(series));
  if (report.tradeCount > 0) assert.ok(series.some((point) => point.eventType === "entry"));
});

test("replay points include equity and drawdown fields", () => {
  const bars = loadDatasetBars("trend_up_5m");
  const report = runBacktestFromOhlcv(bars, { strategyId: "trend_momentum" });
  const series = buildReplaySeries(bars, report);
  const first = series[0];
  if (first) {
    assert.ok(typeof first.equity === "number");
    assert.ok(typeof first.drawdown === "number");
  }
});

test("replay series emits blocked point when safety is blocked", () => {
  const bars = loadDatasetBars("trend_up_5m").slice(0, 2);
  const report = runBacktestFromOhlcv(bars, { strategyId: "trend_momentum" });
  const blockedReport = { ...report, safety: { ...report.safety, blocked: true, status: "SYSTEM BLOCKED" as const, message: "SAFETY BOUNDARY VIOLATION" as const } };
  const series = buildReplaySeries(bars, blockedReport);
  assert.equal(series[0]?.eventType, "blocked");
});
