import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase19FailureAttribution, writePhase19FailureAttribution } from "../src/lib/phase19FailureAttribution.ts";

test("phase19 attribution builds current failure state", () => {
  const report = buildPhase19FailureAttribution();
  assert.ok(report.generatedAt.length > 0);
});

test("phase19 attribution lists repair targets", () => {
  const report = buildPhase19FailureAttribution();
  assert.equal(report.phase20RepairTargets.includes("15m_first_selector"), true);
});

test("phase19 attribution records no trade rate", () => {
  const report = buildPhase19FailureAttribution();
  assert.ok(report.noTradeRate >= 0);
});

test("phase19 attribution has safe verdict vocabulary", () => {
  const report = buildPhase19FailureAttribution();
  assert.ok(["requires_15m_first_repair", "requires_more_data", "no_repair_needed"].includes(report.verdict));
});

test("phase19 attribution writes artifacts", () => {
  const report = writePhase19FailureAttribution();
  assert.ok(Array.isArray(report.primaryFailureCauses));
});
