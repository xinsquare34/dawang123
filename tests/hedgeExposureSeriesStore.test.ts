import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadHedgeExposureSeries, saveHedgeExposureSeries } from "../src/lib/hedgeExposureSeriesStore.ts";

test("exposure series store saves hedge ratio", () => {
  const artifact = saveHedgeExposureSeries({ replayId: "r", datasetVersionId: "d", hedgeRatio: [1], netExposure: [0], grossExposure: [100], root: mkdtempSync(join(tmpdir(), "exposure-")) });
  assert.equal(loadHedgeExposureSeries(artifact.hedgeRatioSeriesPath)[0], 1);
});

test("exposure series store passes balanced series", () => {
  assert.equal(saveHedgeExposureSeries({ replayId: "r", datasetVersionId: "d", hedgeRatio: [1], netExposure: [0], grossExposure: [100], root: mkdtempSync(join(tmpdir(), "exposure-")) }).verdict, "pass");
});

test("exposure series store warns ratio breach", () => {
  assert.equal(saveHedgeExposureSeries({ replayId: "r", datasetVersionId: "d", hedgeRatio: [1.3], netExposure: [10], grossExposure: [100], root: mkdtempSync(join(tmpdir(), "exposure-")) }).verdict, "warning");
});

test("exposure series store blocks net exposure breach", () => {
  assert.equal(saveHedgeExposureSeries({ replayId: "r", datasetVersionId: "d", hedgeRatio: [1], netExposure: [50], grossExposure: [100], root: mkdtempSync(join(tmpdir(), "exposure-")) }).verdict, "blocked");
});

test("exposure series store counts breaches", () => {
  assert.equal(saveHedgeExposureSeries({ replayId: "r", datasetVersionId: "d", hedgeRatio: [1.3, 1], netExposure: [0, 30], grossExposure: [100, 100], root: mkdtempSync(join(tmpdir(), "exposure-")) }).hedgeRatioBreachCount, 1);
});
