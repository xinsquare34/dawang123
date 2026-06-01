import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { createDatasetManifest, computeDatasetHash, derivePromotionCapFromDataset, listDatasetManifests, validateDatasetProvenance } from "../src/lib/datasetManifest.ts";
import { validateOHLCVData } from "../src/lib/dataQuality.ts";

function fixtureManifestPath(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-datasets-")), "datasets.json");
}

test("synthetic dataset manifest is capped at walk-forward validation", () => {
  const rows = loadDatasetBars("trend_up_5m");
  const manifest = createDatasetManifest({
    datasetId: "synthetic_trend",
    filename: "sample_trend_up_5m.csv",
    rows,
    symbol: "SYNTH",
    timeframe: "5m",
    sourceLabel: "synthetic_fixture",
    sourceType: "synthetic",
    schemaType: "generic_ohlcv",
    dataQualityReport: validateOHLCVData(rows),
    persist: false
  });
  assert.equal(manifest.sourceType, "synthetic");
  assert.equal(manifest.provenanceStatus, "valid");
  assert.equal(manifest.promotionCap, "L3_WALK_FORWARD_PASS");
});

test("user offline weak provenance is capped at L3", () => {
  assert.equal(validateDatasetProvenance({ sourceType: "user_offline", sourceLabel: "manual_file" }), "weak");
  assert.equal(derivePromotionCapFromDataset({ sourceType: "user_offline", provenanceStatus: "weak", hasOutOfSample: true, costStressPassed: true }), "L3_WALK_FORWARD_PASS");
});

test("valid user offline data without OOS or cost stress is capped at L4", () => {
  assert.equal(derivePromotionCapFromDataset({ sourceType: "user_offline", provenanceStatus: "valid" }), "L4_COST_STRESS_PASS");
});

test("valid user offline data with OOS and cost stress can reach L5 cap only", () => {
  assert.equal(derivePromotionCapFromDataset({ sourceType: "user_offline", provenanceStatus: "valid", hasOutOfSample: true, costStressPassed: true }), "L5_PAPER_CANDIDATE");
});

test("dataset hash changes when row content changes", () => {
  const rows = loadDatasetBars("trend_up_5m").slice(0, 5);
  const changed = rows.map((bar, index) => (index === 0 ? { ...bar, close: bar.close + 1 } : bar));
  assert.notEqual(computeDatasetHash(rows), computeDatasetHash(changed));
});

test("dataset manifests persist into local research store", () => {
  const rows = loadDatasetBars("range_5m");
  const path = fixtureManifestPath();
  createDatasetManifest({
    datasetId: "range_manifest",
    filename: "sample_range_5m.csv",
    rows,
    symbol: "SYNTH",
    timeframe: "5m",
    sourceLabel: "synthetic_fixture",
    sourceType: "synthetic",
    schemaType: "generic_ohlcv",
    dataQualityReport: validateOHLCVData(rows),
    manifestPath: path
  });
  assert.equal(listDatasetManifests(path).length, 1);
});
