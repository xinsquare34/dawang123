import test from "node:test";
import assert from "node:assert/strict";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { DEFAULT_REBATE_RATES, runRebateSensitivity } from "../src/lib/rebateSensitivity.ts";

test("rebate sensitivity runs all default rebate rates", () => {
  const result = runRebateSensitivity({ rows: loadDatasetBars("trend_up_5m"), baseBacktestConfig: { strategyId: "trend_momentum" } });
  assert.equal(result.withRebateResults.length, DEFAULT_REBATE_RATES.length);
  assert.equal(result.withoutRebateResult.rebateRate, 0);
});

test("rebate dependency curve is ordered by input rebate rates", () => {
  const result = runRebateSensitivity({ rows: loadDatasetBars("trend_up_5m"), baseBacktestConfig: { strategyId: "trend_momentum" }, rebateRates: [0, 0.6, 0.8] });
  assert.deepEqual(result.rebateDependencyCurve.map((point) => point.rebateRate), [0, 0.6, 0.8]);
});

test("rebate sensitivity verdict is explicit and non-live", () => {
  const result = runRebateSensitivity({ rows: loadDatasetBars("trend_up_5m"), baseBacktestConfig: { strategyId: "trend_momentum" } });
  assert.ok(["rebate_independent", "rebate_sensitive_watch", "rebate_dependent_reject"].includes(result.verdict));
});
