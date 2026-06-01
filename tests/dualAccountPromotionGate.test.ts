import test from "node:test";
import assert from "node:assert/strict";
import { evaluateDualAccountPromotionGate } from "../src/lib/dualAccountPromotionGate.ts";

const passInput = { dualAccountAccountingPass: true, hedgeCyclePnlPass: true, hedgeRatioControlPass: true, netExposureControlPass: true, legMismatchSimulationPass: true, rebateDependencyPass: true, dualAccountPaperReplayPass: true, humanReviewPass: true };

test("dual account promotion gate allows manual review only after all dual checks", () => {
  assert.equal(evaluateDualAccountPromotionGate(passInput).maxAllowedStage, "manual_review_required");
});

test("dual account promotion gate caps missing replay at observe only", () => {
  assert.equal(evaluateDualAccountPromotionGate({ ...passInput, dualAccountPaperReplayPass: false }).maxAllowedStage, "observe_only");
});

test("dual account promotion gate blocks hedge ratio failure to research only", () => {
  assert.equal(evaluateDualAccountPromotionGate({ ...passInput, hedgeRatioControlPass: false }).maxAllowedStage, "research_only");
});

test("dual account promotion gate never allows live", () => {
  assert.equal(evaluateDualAccountPromotionGate(passInput).liveAllowed, false);
});

test("dual account promotion gate reports rebate dependency reason", () => {
  assert.ok(evaluateDualAccountPromotionGate({ ...passInput, rebateDependencyPass: false }).blockedReasons.includes("rebate_dependency_not_pass"));
});
