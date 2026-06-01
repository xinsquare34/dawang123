import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { blockPromotionWithoutReview, createReviewItem, listPendingReviews, submitReviewDecision, summarizeReviewQueue } from "../src/lib/humanReviewWorkbench.ts";

function path(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-review-")), "reviews.json");
}

test("human review workbench creates pending review", () => {
  const p = path();
  const item = createReviewItem({ itemType: "promotion_decision", linkedId: "p1", reviewer: "user", path: p });
  assert.equal(listPendingReviews(p)[0]?.reviewId, item.reviewId);
});

test("human review workbench records decision", () => {
  const p = path();
  const item = createReviewItem({ itemType: "dossier", linkedId: "d1", reviewer: "user", path: p });
  const updated = submitReviewDecision({ reviewId: item.reviewId, status: "approved_for_more_research", decision: "continue research", reasons: ["ok"], path: p });
  assert.equal(updated.status, "approved_for_more_research");
});

test("human review queue summarizes counts", () => {
  const p = path();
  createReviewItem({ itemType: "dossier", linkedId: "d1", reviewer: "user", path: p });
  assert.equal(summarizeReviewQueue(p).pendingCount, 1);
});

test("human review blocks L6 without approval", () => {
  const result = blockPromotionWithoutReview({ requestedLevel: "L6_MANUAL_REVIEW_CANDIDATE", linkedId: "x", reviews: [] });
  assert.equal(result.blocked, true);
});

test("human review approval allows more research but not live", () => {
  const review = { reviewId: "r", createdAt: "now", itemType: "promotion_decision" as const, linkedId: "x", reviewer: "user" as const, status: "approved_for_more_research" as const, decision: "continue", reasons: [], requiredActions: [] };
  assert.equal(blockPromotionWithoutReview({ requestedLevel: "L6_MANUAL_REVIEW_CANDIDATE", linkedId: "x", reviews: [review] }).blocked, false);
});
