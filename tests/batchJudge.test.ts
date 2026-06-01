import test from "node:test";
import assert from "node:assert/strict";
import { runBatchJudgment } from "../src/lib/batchJudge.ts";
import { getDatasetRegistry, loadDatasetBars } from "../src/lib/datasetRegistry.ts";

test("batch judge summarizes multiple datasets and strategies", () => {
  const registry = getDatasetRegistry().slice(0, 2);
  const datasets = registry.map((meta) => ({ meta, rows: loadDatasetBars(meta.id) }));
  const result = runBatchJudgment({ datasets, strategies: ["trend_momentum", "mean_reversion"], parameterSets: [{ adx: 20 }, { adx: 25 }] });
  assert.equal(result.datasetCount, 2);
  assert.equal(result.strategyCount, 2);
  assert.equal(result.parameterSetCount, 2);
});

test("batch judge produces top candidates and reason summaries", () => {
  const meta = getDatasetRegistry()[0]!;
  const result = runBatchJudgment({ datasets: [{ meta, rows: loadDatasetBars(meta.id) }], strategies: ["trend_momentum"], parameterSets: [{ adx: 20 }] });
  assert.ok(result.topCandidates.length > 0);
  assert.ok(typeof result.rejectedReasonsSummary === "object");
});

test("batch judge warning arrays are deterministic arrays", () => {
  const meta = getDatasetRegistry()[0]!;
  const result = runBatchJudgment({ datasets: [{ meta, rows: loadDatasetBars(meta.id) }], strategies: ["trend_momentum"], parameterSets: [{ adx: 20 }] });
  assert.ok(Array.isArray(result.overfitWarnings));
  assert.ok(Array.isArray(result.rebateDependencyWarnings));
});
