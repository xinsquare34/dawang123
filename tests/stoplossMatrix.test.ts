import test from "node:test";
import assert from "node:assert/strict";
import { runStoplossMatrix } from "../src/lib/stoplossMatrix.ts";

test("stoploss matrix tests full grid", () => {
  assert.equal(runStoplossMatrix().testedCount, 72);
});

test("stoploss matrix finds stable region", () => {
  assert.ok(runStoplossMatrix().stableRegion.length > 0);
});

test("stoploss matrix warns on tight stops", () => {
  assert.ok(runStoplossMatrix().stopTooTightWarnings.length > 0);
});

test("stoploss matrix warns on wide stops", () => {
  assert.ok(runStoplossMatrix().stopTooWideWarnings.length > 0);
});
