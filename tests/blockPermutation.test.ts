import test from "node:test";
import assert from "node:assert/strict";
import { blockPermutationTest } from "../src/lib/permutation.ts";

test("blockPermutationTest preserves block size and produces null distribution", () => {
  const result = blockPermutationTest({ returns: [0.01, -0.002, 0.004, -0.001, 0.002, 0.003, -0.002, 0.001, 0.005, -0.003], blockSize: 5, permutationCount: 500 });
  assert.equal(result.blockSize, 5);
  assert.equal(result.nullDistribution.length, 500);
  assert.ok(result.pValue > 0 && result.pValue <= 1);
});

test("blockPermutationTest warns when sample is too small", () => {
  const result = blockPermutationTest({ returns: [0.01, -0.01, 0.005], blockSize: 5, permutationCount: 500 });
  assert.equal(result.warning, "sample_too_small_for_block_permutation");
});

test("blockPermutationTest rejects empty return series", () => {
  const result = blockPermutationTest({ returns: [], blockSize: 10, permutationCount: 500 });
  assert.equal(result.verdict, "reject");
  assert.equal(result.pValue, 1);
});
