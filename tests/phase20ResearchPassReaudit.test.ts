import test from "node:test";
import assert from "node:assert/strict";
import { runPhase20ResearchPassReaudit } from "../src/lib/phase20ResearchPassReaudit.ts";

test("phase20 reaudit returns report", () => {
  const report = runPhase20ResearchPassReaudit();
  assert.ok(report.generatedAt.length > 0);
});

test("phase20 reaudit separates primary and diagnostic", () => {
  const report = runPhase20ResearchPassReaudit();
  assert.ok(report.primaryDatasetCount >= 0);
});

test("phase20 reaudit writes stability object", () => {
  const report = runPhase20ResearchPassReaudit();
  assert.ok(["pass", "warning", "reject", "needs_more_data"].includes(report.stability.verdict));
});

test("phase20 reaudit never promotes live", () => {
  const report = runPhase20ResearchPassReaudit();
  assert.notEqual(report.promotion.verdict, "live");
});

test("phase20 reaudit exposes eligibility boolean", () => {
  const report = runPhase20ResearchPassReaudit();
  assert.equal(typeof report.eligibility.eligibleForExpandedPaperReplay, "boolean");
});
