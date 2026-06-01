import test from "node:test";
import assert from "node:assert/strict";
import { buildHedgeCandidateRepairLab, selectRepairCandidate } from "../src/lib/hedgeCandidateRepairLab.ts";

test("repair lab creates all variants", () => {
  assert.equal(buildHedgeCandidateRepairLab("c").length, 9);
});

test("repair lab marks baseline not eligible", () => {
  const baseline = buildHedgeCandidateRepairLab("c").find((item) => item.repairedCandidateId.endsWith("baseline_hedge_v1"));
  assert.equal(baseline?.eligibleForReplay, false);
});

test("repair lab combined repair includes multiple repairs", () => {
  const combined = buildHedgeCandidateRepairLab("c").find((item) => item.repairedCandidateId.endsWith("combined_repair_v1"));
  assert.ok((combined?.appliedRepairs.length ?? 0) > 3);
});

test("repair lab selects requested candidate", () => {
  const selected = selectRepairCandidate(buildHedgeCandidateRepairLab("c"), "combined_repair_v1");
  assert.ok(selected?.repairedCandidateId.endsWith("combined_repair_v1"));
});

test("repair lab exposes expected improvement targets", () => {
  const selected = selectRepairCandidate(buildHedgeCandidateRepairLab("c"), "combined_repair_v1");
  assert.ok(selected?.expectedImprovementTargets.includes("rebate_dependency_reduction"));
});
