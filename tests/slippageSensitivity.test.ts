import test from "node:test";
import assert from "node:assert/strict";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { DEFAULT_SLIPPAGE_SCENARIOS, runSlippageSensitivity } from "../src/lib/slippageSensitivity.ts";

test("slippage sensitivity runs all default scenarios", () => {
  const result = runSlippageSensitivity({ rows: loadDatasetBars("trend_up_5m"), baseBacktestConfig: { strategyId: "trend_momentum" } });
  assert.equal(result.scenarioResults.length, DEFAULT_SLIPPAGE_SCENARIOS.length);
  assert.ok(result.slippageFragilityScore >= 0 && result.slippageFragilityScore <= 1);
});

test("slippage sensitivity can classify fragile strategies", () => {
  const result = runSlippageSensitivity({
    rows: loadDatasetBars("trend_up_5m"),
    baseBacktestConfig: { strategyId: "trend_momentum" },
    slippageScenarios: [0, 0.0005, 0.001]
  });
  assert.ok(["robust", "watch", "fragile"].includes(result.verdict));
});

test("slippage scenario reports retain cost-adjusted backtest output", () => {
  const result = runSlippageSensitivity({ rows: loadDatasetBars("trend_up_5m"), baseBacktestConfig: { strategyId: "trend_momentum" }, slippageScenarios: [0.0005] });
  assert.equal(result.scenarioResults[0]?.report.dataSource, "real_ohlcv");
  assert.ok(result.scenarioResults[0]?.report.netPnLAfterAllCosts !== undefined);
});
