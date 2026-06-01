import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNoRebateSurvival } from "../src/lib/noRebateSurvivalGate.ts";

test("no rebate survival passes positive no-rebate edge", () => {
  const report = evaluateNoRebateSurvival({ expectedGrossEdge: 10, expectedFee: 2, expectedSlippage: 1 });
  assert.equal(report.verdict, "pass");
});

test("no rebate survival blocks materially negative no-rebate edge", () => {
  const report = evaluateNoRebateSurvival({ expectedGrossEdge: 1, expectedFee: 5, expectedSlippage: 1 });
  assert.equal(report.verdict, "blocked");
});

test("no rebate survival detects rebate dependency", () => {
  const report = evaluateNoRebateSurvival({ expectedGrossEdge: 4.8, expectedFee: 5, expectedSlippage: 0.1 });
  assert.equal(report.verdict, "rebate_dependent");
});

test("no rebate survival includes funding and mismatch costs", () => {
  const report = evaluateNoRebateSurvival({ expectedGrossEdge: 5, expectedFee: 1, expectedSlippage: 1, expectedFunding: 1, expectedMismatchCost: 1 });
  assert.equal(report.netExpectedWithoutRebate, 1);
});

test("no rebate survival reports rebate contribution", () => {
  const report = evaluateNoRebateSurvival({ expectedGrossEdge: 20, expectedFee: 2, expectedSlippage: 1 });
  assert.ok(report.rebateContributionPct > 0);
});
