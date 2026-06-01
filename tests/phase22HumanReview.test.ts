import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase22HumanReviewItems, buildPhase22HumanReviewDossier, buildPhase22PromotionReviewLock, decidePhase22Conclusion, generatePhase22HumanReviewMarkdown, writePhase22HumanReviewArtifacts, type Phase22HumanReviewItem } from "../src/lib/phase22HumanReview.ts";

test("phase22 builds ten human review items", () => {
  assert.equal(buildPhase22HumanReviewItems().length, 10);
});

test("phase22 conclusions are restricted", () => {
  const conclusion = buildPhase22HumanReviewDossier().conclusion;
  assert.ok(["approved_for_more_research", "needs_more_data", "rejected"].includes(conclusion));
});

test("phase22 never emits approved for live", () => {
  assert.equal(JSON.stringify(buildPhase22HumanReviewDossier()).includes("approved_for_live"), false);
});

test("phase22 promotion lock blocks live approval", () => {
  assert.equal(buildPhase22PromotionReviewLock().canApproveLive, false);
});

test("phase22 promotion lock blocks api", () => {
  assert.equal(buildPhase22PromotionReviewLock().canConnectApi, false);
});

test("phase22 promotion lock blocks order submit", () => {
  assert.equal(buildPhase22PromotionReviewLock().canSubmitOrder, false);
});

test("phase22 conclusion rejects if any review rejects", () => {
  const items = buildPhase22HumanReviewItems();
  items[0] = { ...items[0]!, decision: "rejected" };
  assert.equal(decidePhase22Conclusion(items), "rejected");
});

test("phase22 conclusion needs data if any review needs data", () => {
  const items: Phase22HumanReviewItem[] = buildPhase22HumanReviewItems().map((review) => ({ ...review, decision: "approved_for_more_research" as const }));
  items[0] = { ...items[0]!, decision: "needs_more_data" };
  assert.equal(decidePhase22Conclusion(items), "needs_more_data");
});

test("phase22 dossier markdown includes review matrix", () => {
  assert.ok(generatePhase22HumanReviewMarkdown().includes("Review Matrix"));
});

test("phase22 dossier markdown states no live execution", () => {
  assert.ok(generatePhase22HumanReviewMarkdown().includes("No Live Execution"));
});

test("phase22 writes required artifacts", () => {
  const result = writePhase22HumanReviewArtifacts();
  assert.ok(result.itemsPath.endsWith("human_review_items.json"));
  assert.ok(result.lockPath.endsWith("promotion_review_lock.json"));
});

test("phase22 review includes rebate dependency check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "rebate_dependency"));
});

test("phase22 review includes overfit check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "overfit_risk"));
});

test("phase22 review includes no-trade overfiltering check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "no_trade_overfiltering"));
});

test("phase22 review includes failed breakout check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "failed_breakout_control"));
});

test("phase22 review includes churn check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "churn_risk"));
});

test("phase22 review includes HedgeCycle PnL check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "hedgecycle_pnl_accounting"));
});

test("phase22 review includes promotion restriction check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "promotion_restriction"));
});

test("phase22 review includes no live execution check", () => {
  assert.ok(buildPhase22HumanReviewItems().some((review) => review.checkId === "no_live_execution"));
});

test("phase22 allowed conclusions exclude live", () => {
  assert.equal(buildPhase22PromotionReviewLock().allowedConclusions.includes("approved_for_more_research"), true);
  assert.equal(buildPhase22PromotionReviewLock().forbiddenConclusions.includes("live_approval_forbidden"), true);
});
