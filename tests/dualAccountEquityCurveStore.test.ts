import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { saveDualAccountEquityCurves, verifyDualAccountEquityCurveHash } from "../src/lib/dualAccountEquityCurveStore.ts";

test("equity curve store saves three curves", () => {
  const artifact = saveDualAccountEquityCurves({ replayId: "r", datasetVersionId: "d", accountA: [1, 2], accountB: [3, 4], combined: [4, 6], root: mkdtempSync(join(tmpdir(), "equity-")) });
  assert.equal(artifact.endEquity, 6);
});

test("equity curve store verifies hash", () => {
  const artifact = saveDualAccountEquityCurves({ replayId: "r", datasetVersionId: "d", accountA: [1, 2], accountB: [3, 4], combined: [4, 6], root: mkdtempSync(join(tmpdir(), "equity-")) });
  assert.equal(verifyDualAccountEquityCurveHash(artifact), true);
});

test("equity curve store detects hash mismatch", () => {
  const artifact = saveDualAccountEquityCurves({ replayId: "r", datasetVersionId: "d", accountA: [1, 2], accountB: [3, 4], combined: [4, 6], root: mkdtempSync(join(tmpdir(), "equity-")) });
  writeFileSync(artifact.combinedEquityPath, "[1]\n");
  assert.equal(verifyDualAccountEquityCurveHash(artifact), false);
});

test("equity curve store computes drawdown", () => {
  const artifact = saveDualAccountEquityCurves({ replayId: "r", datasetVersionId: "d", accountA: [1], accountB: [9], combined: [10, 8, 11], root: mkdtempSync(join(tmpdir(), "equity-")) });
  assert.equal(artifact.combinedMaxDrawdown, 2);
});

test("equity curve store warns single point curve", () => {
  assert.equal(saveDualAccountEquityCurves({ replayId: "r", datasetVersionId: "d", accountA: [1], accountB: [1], combined: [2], root: mkdtempSync(join(tmpdir(), "equity-")) }).verdict, "warning");
});
