import test from "node:test";
import assert from "node:assert/strict";
import { runBacktestFromOhlcv } from "../src/lib/backtest.ts";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { generateTCAReport } from "../src/lib/tca.ts";

test("TCA report contains institutional cost fields", () => {
  const report = runBacktestFromOhlcv(loadDatasetBars("trend_up_5m"), { strategyId: "trend_momentum" });
  const tca = generateTCAReport({ report });
  assert.ok("latencyPenaltyEstimate" in tca);
  assert.ok("costAsPctOfNotional" in tca);
});

test("TCA rejects non-positive net after total cost", () => {
  const report = { ...runBacktestFromOhlcv(loadDatasetBars("trend_up_5m"), { strategyId: "trend_momentum" }), grossPnL: 0, rebateDependencyScore: 0 };
  const tca = generateTCAReport({ report, latencyPenaltyEstimate: 10 });
  assert.equal(tca.verdict, "reject");
});

test("TCA flags high rebate dependency as reject_for_live", () => {
  const report = { ...runBacktestFromOhlcv(loadDatasetBars("trend_up_5m"), { strategyId: "trend_momentum" }), rebateDependencyScore: 0.8 };
  const tca = generateTCAReport({ report });
  assert.equal(tca.verdict, "reject_for_live");
});
