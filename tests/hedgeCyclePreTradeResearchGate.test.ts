import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePreTradeResearchGate } from "../src/lib/hedgeCyclePreTradeResearchGate.ts";

test("pre-trade gate allows full pass", () => {
  const report = evaluatePreTradeResearchGate({ regimeVerdict: "tradable_high_quality", noRebateVerdict: "pass", minimumEdgeVerdict: "pass", failedBreakoutVerdict: "pass", mismatchRisk: "low", netExposurePct: 0.05, churnRiskVerdict: "pass" });
  assert.equal(report.finalDecision, "allow");
});

test("pre-trade gate allows small size for warning band", () => {
  const report = evaluatePreTradeResearchGate({ regimeVerdict: "tradable_small_size", noRebateVerdict: "pass_with_warning", minimumEdgeVerdict: "small_size_only", failedBreakoutVerdict: "pass", mismatchRisk: "low", netExposurePct: 0.05, churnRiskVerdict: "warning" });
  assert.equal(report.finalDecision, "allow_small_size");
});

test("pre-trade gate observes wait retest", () => {
  const report = evaluatePreTradeResearchGate({ regimeVerdict: "tradable_high_quality", noRebateVerdict: "pass", minimumEdgeVerdict: "pass", failedBreakoutVerdict: "wait_retest", mismatchRisk: "low", netExposurePct: 0.05, churnRiskVerdict: "pass" });
  assert.equal(report.finalDecision, "observe_only");
});

test("pre-trade gate blocks high mismatch", () => {
  const report = evaluatePreTradeResearchGate({ regimeVerdict: "tradable_high_quality", noRebateVerdict: "pass", minimumEdgeVerdict: "pass", failedBreakoutVerdict: "pass", mismatchRisk: "high", netExposurePct: 0.05, churnRiskVerdict: "pass" });
  assert.equal(report.finalDecision, "blocked");
});

test("pre-trade gate blocks high net exposure", () => {
  const report = evaluatePreTradeResearchGate({ regimeVerdict: "tradable_high_quality", noRebateVerdict: "pass", minimumEdgeVerdict: "pass", failedBreakoutVerdict: "pass", mismatchRisk: "low", netExposurePct: 0.3, churnRiskVerdict: "pass" });
  assert.equal(report.reasons.includes("net_exposure_too_high"), true);
});
