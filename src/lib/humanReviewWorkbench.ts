import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { PromotionLevel } from "./promotionGate.ts";

export interface HumanReviewItem {
  reviewId: string;
  createdAt: string;
  itemType: "strategy" | "dataset" | "experiment" | "dossier" | "promotion_decision" | "failure_memory";
  linkedId: string;
  reviewer: "user" | "unknown";
  status: "pending" | "approved_for_more_research" | "rejected" | "needs_more_data" | "archived";
  decision: string;
  reasons: string[];
  requiredActions: string[];
  reviewedAt?: string;
}

interface HumanReviewStore {
  reviews: HumanReviewItem[];
}

function readStore(path = "data/research/human_reviews.json"): HumanReviewStore {
  if (!existsSync(path)) return { reviews: [] };
  return JSON.parse(readFileSync(path, "utf8")) as HumanReviewStore;
}

function writeStore(store: HumanReviewStore, path = "data/research/human_reviews.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function createReviewItem(input: Omit<HumanReviewItem, "reviewId" | "createdAt" | "status" | "decision" | "reasons" | "requiredActions"> & { reviewId?: string; path?: string }): HumanReviewItem {
  const item: HumanReviewItem = {
    ...input,
    reviewId: input.reviewId ?? `review_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    status: "pending",
    decision: "pending",
    reasons: [],
    requiredActions: ["human review required before manual review candidate"]
  };
  const store = readStore(input.path);
  store.reviews.push(item);
  writeStore(store, input.path);
  return item;
}

export function submitReviewDecision(input: { reviewId: string; status: HumanReviewItem["status"]; decision: string; reasons: string[]; requiredActions?: string[]; path?: string }): HumanReviewItem {
  const store = readStore(input.path);
  const index = store.reviews.findIndex((review) => review.reviewId === input.reviewId);
  if (index < 0) throw new Error(`review_not_found:${input.reviewId}`);
  const updated = { ...store.reviews[index]!, status: input.status, decision: input.decision, reasons: input.reasons, requiredActions: input.requiredActions ?? [], reviewedAt: new Date().toISOString() };
  store.reviews[index] = updated;
  writeStore(store, input.path);
  return updated;
}

export function listPendingReviews(path?: string): HumanReviewItem[] {
  return readStore(path).reviews.filter((review) => review.status === "pending");
}

export function summarizeReviewQueue(path?: string): { pendingCount: number; approvedCount: number; rejectedCount: number } {
  const reviews = readStore(path).reviews;
  return {
    pendingCount: reviews.filter((review) => review.status === "pending").length,
    approvedCount: reviews.filter((review) => review.status === "approved_for_more_research").length,
    rejectedCount: reviews.filter((review) => review.status === "rejected").length
  };
}

export function blockPromotionWithoutReview(input: { requestedLevel: PromotionLevel; linkedId: string; reviews: HumanReviewItem[] }): { blocked: boolean; reason: string } {
  if (input.requestedLevel !== "L6_MANUAL_REVIEW_CANDIDATE") return { blocked: false, reason: "review_not_required_for_lower_level" };
  const approved = input.reviews.some((review) => review.linkedId === input.linkedId && review.status === "approved_for_more_research");
  return approved ? { blocked: false, reason: "human_review_recorded" } : { blocked: true, reason: "manual_review_candidate_requires_human_review" };
}
