import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listMatrixResults, loadMatrixResult, saveMatrixResult, summarizeMatrixArtifacts, verifyMatrixHash } from "../src/lib/matrixResultStore.ts";

test("matrix store saves and verifies result hash", () => {
  const root = mkdtempSync(join(tmpdir(), "matrix-store-"));
  const record = saveMatrixResult({ matrixType: "stoploss", datasetId: "d1", strategyVersionId: "v1", result: { testedCount: 3 }, verdict: "pass", root });
  assert.equal(verifyMatrixHash(record), true);
});

test("matrix store loads result payload", () => {
  const root = mkdtempSync(join(tmpdir(), "matrix-store-"));
  const record = saveMatrixResult({ matrixType: "takeprofit", datasetId: "d1", strategyVersionId: "v1", result: { verdict: "stable" }, root });
  assert.deepEqual(loadMatrixResult(record.path).result, { verdict: "stable" });
});

test("matrix store lists multiple artifact types", () => {
  const root = mkdtempSync(join(tmpdir(), "matrix-store-"));
  saveMatrixResult({ matrixType: "time_stop", datasetId: "d1", strategyVersionId: "v1", result: {}, root });
  saveMatrixResult({ matrixType: "fee_rebate", datasetId: "d1", strategyVersionId: "v1", result: {}, root });
  assert.equal(listMatrixResults(root).length, 2);
});

test("matrix store summary groups by type", () => {
  const root = mkdtempSync(join(tmpdir(), "matrix-store-"));
  saveMatrixResult({ matrixType: "fake_breakout", datasetId: "d1", strategyVersionId: "v1", result: {}, root });
  const summary = summarizeMatrixArtifacts(listMatrixResults(root));
  assert.equal(summary.byType.fake_breakout, 1);
});

test("matrix store preserves warnings", () => {
  const root = mkdtempSync(join(tmpdir(), "matrix-store-"));
  const record = saveMatrixResult({ matrixType: "position_sizing", datasetId: "d1", strategyVersionId: "v1", result: {}, warnings: ["risk_budget_review"], root });
  assert.ok(record.warnings.includes("risk_budget_review"));
});
