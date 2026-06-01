import test from "node:test";
import assert from "node:assert/strict";
import { compareBacktestAndPaper, suggestInvestigationFocus } from "../src/lib/backtestPaperComparator.ts";

const backtest = { winRate: 0.55, expectancy: 0.01, maxDrawdown: 0.1, slippage: 0.001, tradeCount: 100, avgHoldBars: 8 };

test("backtest paper comparator requires enough paper samples", () => {
  const report = compareBacktestAndPaper({ strategyName: "s", strategyVersionId: "v", backtestMetrics: backtest, paperMetrics: { ...backtest, tradeCount: 10 } });
  assert.equal(report.verdict, "insufficient_paper_data");
});

test("backtest paper comparator classifies aligned paper", () => {
  const report = compareBacktestAndPaper({ strategyName: "s", strategyVersionId: "v", backtestMetrics: backtest, paperMetrics: { ...backtest, tradeCount: 80 } });
  assert.equal(report.verdict, "aligned");
});

test("backtest paper comparator detects severe slippage deviation", () => {
  const report = compareBacktestAndPaper({ strategyName: "s", strategyVersionId: "v", backtestMetrics: backtest, paperMetrics: { ...backtest, tradeCount: 80, slippage: 0.004 } });
  assert.equal(report.verdict, "severe_deviation");
  assert.ok(report.explanationCandidates.includes("execution_model_needs_revision"));
});

test("backtest paper comparator suggests overfit investigation", () => {
  const report = compareBacktestAndPaper({ strategyName: "s", strategyVersionId: "v", backtestMetrics: backtest, paperMetrics: { ...backtest, tradeCount: 80, winRate: 0.4 } });
  assert.ok(suggestInvestigationFocus(report).includes("strategy_decay_or_overfit"));
});
