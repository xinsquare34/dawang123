import test from "node:test";
import assert from "node:assert/strict";
import { runTimeStopMatrix } from "../src/lib/timeStopMatrix.ts";

test("time stop matrix tests full grid", () => {
  assert.equal(runTimeStopMatrix().testedCount, 20);
});

test("time stop matrix selects max hold", () => {
  assert.ok(runTimeStopMatrix().bestMaxHoldBars);
});

test("time stop matrix warns overstaying", () => {
  assert.ok(runTimeStopMatrix().overstayingWarnings.length > 0);
});

test("time stop matrix warns early exits", () => {
  assert.ok(runTimeStopMatrix().earlyExitWarnings.length > 0);
});
