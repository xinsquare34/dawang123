import test from "node:test";
import assert from "node:assert/strict";
import { runBacktest, runBacktestFromOhlcv } from "../src/lib/backtest.ts";
import { importOhlcvCsvFromFile } from "../src/lib/csvImport.ts";
import { generateMockOHLCV } from "../src/lib/mockData.ts";

test("backtest blocks low-quality data before strategy execution", () => {
  const report = runBacktest([{ timestamp: 1, open: 1, high: 0, low: 2, close: 1, volume: 0 }]);
  assert.equal(report.verdict, "needs_more_data");
  assert.match(report.reasons.join(" "), /data quality/);
});

test("backtest returns audited report with safety status and parameters", () => {
  const report = runBacktest(generateMockOHLCV(160), { strategyId: "trend_momentum", rebateRate: 0.6 });
  assert.equal(report.safety.blocked, false);
  assert.equal(report.params.rebateRate, 0.6);
  assert.equal(report.dataSource, "real_ohlcv");
  assert.ok(Array.isArray(report.equityCurve));
  assert.ok(Array.isArray(report.tradeJournal));
});

test("sample OHLCV CSV runs a real Trend Momentum backtest with trade journal and costs", () => {
  const imported = importOhlcvCsvFromFile("data/sample_ohlcv.csv", "synthetic_sample_csv");
  const report = runBacktestFromOhlcv(imported.bars, { strategyId: "trend_momentum", rebateRate: 0.6, slippagePct: 0.0005 });
  assert.equal(report.dataSource, "real_ohlcv");
  assert.ok(report.tradeJournal.length > 0);
  assert.equal(report.tradeCount, report.tradeJournal.length);
  assert.ok(report.feePaid > 0);
  assert.ok(report.rebateReceived > 0);
  assert.ok(report.slippageCost > 0);
  assert.equal(Number((report.grossPnL - report.effectiveFee - report.slippageCost - report.fundingCost).toFixed(6)), Number(report.netPnLAfterAllCosts.toFixed(6)));
  assert.equal(Number((report.netPnLAfterAllCosts - report.rebateReceived).toFixed(6)), Number(report.withoutRebatePnL.toFixed(6)));
  assert.ok(report.tradeJournal.some((trade) => trade.failureReason === "time_stop"));
});
