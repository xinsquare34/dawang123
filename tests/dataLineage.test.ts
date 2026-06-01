import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { hashTransformConfig, listDataLineageRecords, recordDataTransform } from "../src/lib/dataLineage.ts";

function tempLineagePath(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-lineage-")), "data_lineage.json");
}

test("data transform records include deterministic config hash", () => {
  const path = tempLineagePath();
  const record = recordDataTransform({
    datasetId: "dataset_clean",
    parentDatasetId: "dataset_raw",
    transformType: "clean",
    transformConfig: { dropDuplicates: true, timezone: "UTC" },
    inputHash: "input_hash",
    outputHash: "output_hash",
    notes: ["removed duplicate timestamp"],
    lineagePath: path
  });
  assert.equal(record.transformConfigHash, hashTransformConfig({ dropDuplicates: true, timezone: "UTC" }));
  assert.equal(listDataLineageRecords(path).length, 1);
});

test("different transform configs produce different hashes", () => {
  assert.notEqual(hashTransformConfig({ window: 300 }), hashTransformConfig({ window: 500 }));
});

test("lineage can record import and split chain", () => {
  const path = tempLineagePath();
  recordDataTransform({ datasetId: "raw", parentDatasetId: null, transformType: "import", transformConfig: { schema: "generic_ohlcv" }, inputHash: "file", outputHash: "raw_hash", notes: [], lineagePath: path });
  recordDataTransform({ datasetId: "train", parentDatasetId: "raw", transformType: "split", transformConfig: { train: 0.6, test: 0.2 }, inputHash: "raw_hash", outputHash: "train_hash", notes: ["walk-forward split"], lineagePath: path });
  const records = listDataLineageRecords(path);
  assert.equal(records.length, 2);
  assert.equal(records[1]!.parentDatasetId, "raw");
});
