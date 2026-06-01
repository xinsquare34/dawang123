import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase21ExpandedDownloadPlan, writePhase21ExpandedDownloadPlan } from "../src/lib/phase21ExpandedPaperReplay.ts";

test("phase21 download plan uses kline workspace", () => {
  assert.equal(buildPhase21ExpandedDownloadPlan().workspaceRoot, "k线数据分析");
});

test("phase21 download plan prioritizes BTC and ETH 15m", () => {
  const plan = buildPhase21ExpandedDownloadPlan(["2026-02"]);
  assert.equal(plan.items.filter((item) => item.priority === "primary_15m").length, 2);
});

test("phase21 download plan keeps 5m diagnostic", () => {
  const plan = buildPhase21ExpandedDownloadPlan(["2026-02"]);
  assert.ok(plan.items.some((item) => item.interval === "5m" && item.priority === "diagnostic_5m"));
});

test("phase21 download plan does not mention credentials", () => {
  assert.equal(/api key|secret|account access/i.test(buildPhase21ExpandedDownloadPlan().batchCommand), false);
});

test("phase21 download plan emits normalization command", () => {
  assert.ok(buildPhase21ExpandedDownloadPlan().normalizationCommand.includes("normalize-public-kline-batch"));
});

test("phase21 download plan supports custom month list", () => {
  const plan = buildPhase21ExpandedDownloadPlan(["2026-01", "2026-02"]);
  assert.ok(plan.items.some((item) => item.month === "2026-01"));
  assert.ok(plan.items.some((item) => item.month === "2026-02"));
});

test("phase21 download plan marks 15m required", () => {
  assert.equal(buildPhase21ExpandedDownloadPlan(["2026-01"]).items.find((item) => item.interval === "15m")?.requiredThisPhase, true);
});

test("phase21 download plan marks 5m not required", () => {
  assert.equal(buildPhase21ExpandedDownloadPlan(["2026-01"]).items.find((item) => item.interval === "5m")?.requiredThisPhase, false);
});

test("phase21 download plan writes index file", () => {
  const plan = writePhase21ExpandedDownloadPlan(buildPhase21ExpandedDownloadPlan(["2026-02"]));
  assert.equal(plan.items.filter((item) => item.interval === "15m").length, 2);
});

test("phase21 download plan safety boundary is explicit", () => {
  assert.ok(buildPhase21ExpandedDownloadPlan().safetyBoundary.includes("no order execution"));
});

