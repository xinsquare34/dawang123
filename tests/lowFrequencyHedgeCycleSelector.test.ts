import test from "node:test";
import assert from "node:assert/strict";
import { selectLowFrequencyHedgeCycles } from "../src/lib/lowFrequencyHedgeCycleSelector.ts";

test("selector passes when selected quality improves", () => {
  const report = selectLowFrequencyHedgeCycles({ opportunities: Array.from({ length: 10 }, (_, index) => ({ opportunityId: String(index), qualityScore: index < 6 ? 90 : 30, finalDecision: index < 6 ? "allow" : "no_trade", reason: "quality" })), minSelected: 5 });
  assert.equal(report.verdict, "pass");
});

test("selector reports insufficient opportunities", () => {
  const report = selectLowFrequencyHedgeCycles({ opportunities: [], minSelected: 1 });
  assert.equal(report.verdict, "insufficient_opportunities");
});

test("selector counts blocked opportunities", () => {
  const report = selectLowFrequencyHedgeCycles({ opportunities: [{ opportunityId: "a", qualityScore: 10, finalDecision: "blocked", reason: "failed_breakout" }], minSelected: 1 });
  assert.equal(report.blockedCount, 1);
});

test("selector calculates turnover reduction", () => {
  const report = selectLowFrequencyHedgeCycles({ opportunities: [
    { opportunityId: "a", qualityScore: 80, finalDecision: "allow", reason: "ok" },
    { opportunityId: "b", qualityScore: 20, finalDecision: "no_trade", reason: "weak" }
  ], minSelected: 1 });
  assert.equal(report.turnoverReductionPct, 0.5);
});

test("selector keeps unique blocked reasons", () => {
  const report = selectLowFrequencyHedgeCycles({ opportunities: [
    { opportunityId: "a", qualityScore: 10, finalDecision: "blocked", reason: "failed_breakout" },
    { opportunityId: "b", qualityScore: 10, finalDecision: "blocked", reason: "failed_breakout" }
  ], minSelected: 1 });
  assert.deepEqual(report.blockedReasons, ["failed_breakout"]);
});
