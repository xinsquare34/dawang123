import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase18FailureDeltaReview, writePhase18FailureDeltaReview } from "../src/lib/phase18FailureDeltaReview.ts";

test("phase18 delta review builds report", () => {
  const report = buildPhase18FailureDeltaReview();
  assert.ok(report.phase17CycleCount >= report.phase18CycleCount);
});

test("phase18 delta review identifies filters", () => {
  const report = buildPhase18FailureDeltaReview();
  assert.equal(report.filtersLikelyResponsible.includes("cost_positive_filter_v1"), true);
});

test("phase18 delta review has selection risk", () => {
  const report = buildPhase18FailureDeltaReview();
  assert.ok(["low", "medium", "high"].includes(report.selectionBiasRisk));
});

test("phase18 delta review writes markdown/json", () => {
  const report = writePhase18FailureDeltaReview();
  assert.ok(report.generatedAt.length > 0);
});

test("phase18 delta review keeps redesign verdict vocabulary", () => {
  const report = buildPhase18FailureDeltaReview();
  assert.ok(["improved_but_failed", "no_material_improvement", "needs_redesign"].includes(report.verdict));
});
