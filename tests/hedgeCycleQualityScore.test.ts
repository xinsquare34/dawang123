import test from "node:test";
import assert from "node:assert/strict";
import { scoreHedgeCycleQuality } from "../src/lib/hedgeCycleQualityScore.ts";

test("quality score marks high quality cycles", () => {
  const score = scoreHedgeCycleQuality({ regimeScore: 90, noRebatePass: true, edgeToCostRatio: 3, failedBreakoutBlocked: false, mismatchRisk: "low", netExposurePct: 0.05, churnRiskLevel: "low" });
  assert.equal(score.verdict, "high_quality");
});

test("quality score blocks failed breakout", () => {
  const score = scoreHedgeCycleQuality({ regimeScore: 90, noRebatePass: true, edgeToCostRatio: 3, failedBreakoutBlocked: true, mismatchRisk: "low", netExposurePct: 0.05, churnRiskLevel: "low" });
  assert.equal(score.verdict, "blocked");
});

test("quality score blocks high mismatch", () => {
  const score = scoreHedgeCycleQuality({ regimeScore: 90, noRebatePass: true, edgeToCostRatio: 3, failedBreakoutBlocked: false, mismatchRisk: "high", netExposurePct: 0.05, churnRiskLevel: "low" });
  assert.equal(score.reasons.includes("mismatch_risk_high"), true);
});

test("quality score handles no-rebate warning", () => {
  const score = scoreHedgeCycleQuality({ regimeScore: 75, noRebatePass: false, noRebateWarning: true, edgeToCostRatio: 2, failedBreakoutBlocked: false, mismatchRisk: "low", netExposurePct: 0.05, churnRiskLevel: "low" });
  assert.ok(score.noRebateScore >= 60);
});

test("quality score penalizes churn", () => {
  const score = scoreHedgeCycleQuality({ regimeScore: 75, noRebatePass: true, edgeToCostRatio: 2, failedBreakoutBlocked: false, mismatchRisk: "low", netExposurePct: 0.05, churnRiskLevel: "high" });
  assert.equal(score.reasons.includes("churn_risk_high"), true);
});
