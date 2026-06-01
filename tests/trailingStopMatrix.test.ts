import test from "node:test";
import assert from "node:assert/strict";
import { runTrailingStopMatrix } from "../src/lib/trailingStopMatrix.ts";

test("trailing stop matrix tests full grid", () => {
  assert.equal(runTrailingStopMatrix().testedCount, 16);
});

test("trailing stop matrix finds lock-profit candidate", () => {
  assert.ok(runTrailingStopMatrix().bestByLockProfit);
});

test("trailing stop matrix warns premature exits", () => {
  assert.ok(runTrailingStopMatrix().prematureExitWarnings.length > 0);
});

test("trailing stop matrix warns giveback", () => {
  assert.ok(runTrailingStopMatrix().givebackWarnings.length > 0);
});
