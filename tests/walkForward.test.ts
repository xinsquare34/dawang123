import test from "node:test";
import assert from "node:assert/strict";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { walkForwardValidation } from "../src/lib/validation.ts";

test("walkForwardValidation produces train/test windows and metrics", () => {
  const rows = loadDatasetBars("trend_up_5m");
  const result = walkForwardValidation({ rows, strategy: "trend_momentum", trainWindow: 120, testWindow: 60, stepSize: 60 });
  assert.ok(result.windows.length > 0);
  assert.equal(result.trainMetrics.length, result.windows.length);
  assert.equal(result.testMetrics.length, result.windows.length);
});

test("walkForwardValidation rejects insufficient samples", () => {
  const rows = loadDatasetBars("trend_up_5m").slice(0, 40);
  const result = walkForwardValidation({ rows, strategy: "trend_momentum", trainWindow: 80, testWindow: 40, stepSize: 20 });
  assert.equal(result.verdict, "needs_more_data");
});

test("walkForwardValidation emits bounded degradation and stability scores", () => {
  const rows = loadDatasetBars("range_5m");
  const result = walkForwardValidation({ rows, strategy: "mean_reversion", trainWindow: 120, testWindow: 60, stepSize: 60 });
  assert.ok(result.degradationScore >= 0 && result.degradationScore <= 1);
  assert.ok(result.stabilityScore >= 0 && result.stabilityScore <= 1);
});
