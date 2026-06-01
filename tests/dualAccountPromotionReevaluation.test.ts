import test from "node:test";
import assert from "node:assert/strict";
import { evaluateDualAccountPromotionGate, reevaluateDualAccountPromotion } from "../src/lib/dualAccountPromotionGate.ts";

const decision = evaluateDualAccountPromotionGate({ dualAccountAccountingPass: true, hedgeCyclePnlPass: true, hedgeRatioControlPass: true, netExposureControlPass: true, legMismatchSimulationPass: true, rebateDependencyPass: true, dualAccountPaperReplayPass: true, humanReviewPass: false });

test("dual account promotion reevaluation uses hedge cycle ranking", () => {
  assert.equal(reevaluateDualAccountPromotion({ replayEvidencePresent: true, robustnessVerdict: "observe_only", eligibilityPass: false, rankingPrimaryMetric: "hedge_cycle", decision }).rankingPrimaryMetric, "hedge_cycle");
});

test("dual account promotion reevaluation rejects invalid primary metric", () => {
  assert.equal(reevaluateDualAccountPromotion({ replayEvidencePresent: true, robustnessVerdict: "observe_only", eligibilityPass: true, rankingPrimaryMetric: "invalid", decision }).verdict, "reject");
});

test("dual account promotion reevaluation stays observe only when eligibility fails", () => {
  assert.equal(reevaluateDualAccountPromotion({ replayEvidencePresent: true, robustnessVerdict: "observe_only", eligibilityPass: false, rankingPrimaryMetric: "hedge_cycle", decision }).verdict, "research_only");
});

test("dual account promotion reevaluation includes missing replay reason", () => {
  assert.ok(reevaluateDualAccountPromotion({ replayEvidencePresent: false, robustnessVerdict: "needs_more_data", eligibilityPass: false, rankingPrimaryMetric: "hedge_cycle", decision }).reasons.includes("dual_account_replay_missing"));
});

test("dual account promotion reevaluation never returns live stage", () => {
  assert.notEqual(reevaluateDualAccountPromotion({ replayEvidencePresent: true, robustnessVerdict: "observe_only", eligibilityPass: true, rankingPrimaryMetric: "hedge_cycle", decision }).verdict, "live");
});
