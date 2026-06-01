import test from "node:test";
import assert from "node:assert/strict";
import { classifyPermutationPValue, runPermutationTest } from "../src/lib/permutation.ts";

test("permutation test emits pValue and rejects non-significant result", () => {
  const result = runPermutationTest({
    returns: [0.01, -0.01, 0.01, -0.01, 0.005, -0.005, 0.002, -0.002],
    iterations: 500,
    actualMetric: -1,
    seed: 11
  });
  assert.ok(result.pValue > 0.05);
  assert.equal(result.verdict, "reject");
  assert.equal(result.permutationCount, 500);
  assert.equal(result.tail, "one_tail");
  assert.ok(Array.isArray(result.nullDistribution));
});

test("permutation pValue boundaries are classified explicitly", () => {
  assert.equal(classifyPermutationPValue(0.050001), "reject");
  assert.equal(classifyPermutationPValue(0.05), "weak_pass");
  assert.equal(classifyPermutationPValue(0.010001), "weak_pass");
  assert.equal(classifyPermutationPValue(0.01), "pass_to_next_validation");
  assert.equal(classifyPermutationPValue(0.001), "pass_to_next_validation");
});

test("permutation count below 500 raises warning and empty series rejects", () => {
  const lowCount = runPermutationTest({ returns: [0.1, -0.02, 0.03], iterations: 10, seed: 1 });
  assert.equal(lowCount.permutationCount, 500);
  assert.ok(lowCount.warnings.includes("permutation_count_below_minimum_raised_to_500"));
  const empty = runPermutationTest({ returns: [], iterations: 10 });
  assert.equal(empty.verdict, "reject");
  assert.equal(empty.pValue, 1);
  assert.ok(empty.warnings.includes("empty_return_series"));
});
