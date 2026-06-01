import test from "node:test";
import assert from "node:assert/strict";
import { runTakeprofitMatrix } from "../src/lib/takeprofitMatrix.ts";

test("takeprofit matrix tests full grid", () => {
  assert.equal(runTakeprofitMatrix().testedCount, 54);
});

test("takeprofit matrix finds best expectancy", () => {
  assert.ok(runTakeprofitMatrix().bestByExpectancy);
});

test("takeprofit matrix warns on close targets", () => {
  assert.ok(runTakeprofitMatrix().takeProfitTooCloseWarnings.length > 0);
});

test("takeprofit matrix uses stable regions", () => {
  assert.ok(runTakeprofitMatrix().stableRegion.length > 0);
});
