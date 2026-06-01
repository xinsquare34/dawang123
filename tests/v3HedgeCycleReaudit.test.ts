import test from "node:test";
import assert from "node:assert/strict";
import { comparePhase17Phase18Phase19, runV3HedgeCycleReaudit } from "../src/lib/v3HedgeCycleReaudit.ts";

test("v3 reaudit builds stability bundle", () => {
  const result = runV3HedgeCycleReaudit();
  assert.ok(result.stability.datasetCount >= 0);
});

test("v3 reaudit uses hedge cycle ranking", () => {
  const result = runV3HedgeCycleReaudit();
  assert.equal(result.ranking.primaryMetric, "hedge_cycle");
});

test("v3 reaudit writes eligibility", () => {
  const result = runV3HedgeCycleReaudit();
  assert.equal(typeof result.eligibility.eligibleForExpandedPaperReplay, "boolean");
});

test("v3 comparison exposes verdicts", () => {
  const result = comparePhase17Phase18Phase19();
  assert.ok(result.phase19Verdict.length > 0);
});

test("v3 promotion never becomes live", () => {
  const result = runV3HedgeCycleReaudit();
  assert.notEqual(result.promotion.verdict, "live");
});
