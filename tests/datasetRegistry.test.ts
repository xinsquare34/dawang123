import test from "node:test";
import assert from "node:assert/strict";
import { DATASET_FIXTURE_DEFINITIONS, getDatasetRegistry, loadDatasetBars } from "../src/lib/datasetRegistry.ts";

test("DatasetRegistry exposes five synthetic fixtures", () => {
  const registry = getDatasetRegistry();
  assert.equal(registry.length, 5);
  assert.equal(DATASET_FIXTURE_DEFINITIONS.length, 5);
  assert.ok(registry.every((dataset) => dataset.synthetic));
});

test("each fixture has at least 300 rows and quality score", () => {
  const registry = getDatasetRegistry();
  for (const dataset of registry) {
    assert.ok(dataset.rowCount >= 300, dataset.id);
    assert.ok(dataset.dataQualityScore >= 80, dataset.id);
    assert.ok(dataset.startTime !== null);
    assert.ok(dataset.endTime !== null);
  }
});

test("registered dataset bars are loadable with symbol and timeframe", () => {
  const bars = loadDatasetBars("trend_up_5m");
  assert.ok(bars.length >= 300);
  assert.equal(bars[0]?.symbol, "SYNTH-TREND-UP");
  assert.equal(bars[0]?.timeframe, "5m");
});
