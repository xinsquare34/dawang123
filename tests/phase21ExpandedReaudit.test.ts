import test from "node:test";
import assert from "node:assert/strict";
import { runPhase21ExpandedReaudit, runPhase21ExpandedReplay } from "../src/lib/phase21ExpandedPaperReplay.ts";

test("phase21 reaudit returns generated report", () => {
  runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(runPhase21ExpandedReaudit().generatedAt.length > 0);
});

test("phase21 reaudit includes replay index", () => {
  const report = runPhase21ExpandedReaudit();
  assert.ok(report.replayIndex.replayCount >= 0);
});

test("phase21 reaudit separates primary and diagnostic counts", () => {
  const report = runPhase21ExpandedReaudit();
  assert.ok(report.primaryDatasetCount >= 0);
  assert.ok(report.diagnosticDatasetCount >= 0);
});

test("phase21 reaudit emits stability result", () => {
  assert.ok(["pass", "warning", "reject", "needs_more_data"].includes(runPhase21ExpandedReaudit().stability.verdict));
});

test("phase21 reaudit emits regime result", () => {
  assert.ok(["pass", "observe_only", "reject", "needs_more_data"].includes(runPhase21ExpandedReaudit().regime.verdict));
});

test("phase21 reaudit emits timeframe result", () => {
  assert.ok(["pass", "warning", "reject", "needs_more_data"].includes(runPhase21ExpandedReaudit().timeframe.verdict));
});

test("phase21 reaudit computes robustness", () => {
  assert.ok(runPhase21ExpandedReaudit().robustness.totalScore >= 0);
});

test("phase21 reaudit exposes eligibility boolean", () => {
  assert.equal(typeof runPhase21ExpandedReaudit().eligibility.eligibleForExpandedPaperReplay, "boolean");
});

test("phase21 reaudit never returns live promotion", () => {
  assert.notEqual(runPhase21ExpandedReaudit().promotion.verdict, "live");
});

test("phase21 reaudit writes warnings array", () => {
  assert.ok(Array.isArray(runPhase21ExpandedReaudit().warnings));
});

