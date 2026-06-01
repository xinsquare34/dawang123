import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase28HumanReviewReport, generatePhase28HumanReviewDossier, writePhase28HumanReviewArtifacts } from "../src/lib/phase28HumanReviewReApproval.ts";

test("phase28 builds human review report", () => {
  const report = buildPhase28HumanReviewReport();
  assert.equal(report.phase, "28");
  assert.equal(report.noLiveExecution, true);
});

test("phase28 emits the required review items", () => {
  const report = buildPhase28HumanReviewReport();
  assert.equal(report.reviewItems.length, 10);
  assert.ok(report.reviewItems.some((item) => item.check === "rebate_dependency"));
  assert.ok(report.reviewItems.some((item) => item.check === "no_live_execution"));
});

test("phase28 decision never approves live", () => {
  const report = buildPhase28HumanReviewReport();
  assert.notEqual(report.decision, "approved_for_live");
  assert.equal(report.promotionReviewLock.approvedForLive, false);
});

test("phase28 caps promotion at more research only", () => {
  const report = buildPhase28HumanReviewReport();
  assert.equal(report.promotionReviewLock.maxAllowedStage, "more_research_only");
  assert.equal(report.promotionReviewLock.approvedForTestnet, false);
});

test("phase28 dossier contains no live notice", () => {
  const report = buildPhase28HumanReviewReport();
  assert.ok(generatePhase28HumanReviewDossier(report).includes("No Live Execution"));
});

test("phase28 writer saves artifacts", () => {
  const report = writePhase28HumanReviewArtifacts();
  assert.equal(report.noLiveExecution, true);
});
