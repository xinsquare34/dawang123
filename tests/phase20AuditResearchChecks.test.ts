import test from "node:test";
import assert from "node:assert/strict";
import { runResearchAudit } from "../src/lib/auditResearch.ts";

test("phase20 audit research remains non-blocked in current workspace", () => {
  const report = runResearchAudit();
  assert.notEqual(report.status, "BLOCKED");
});

test("phase20 audit checks phase20 replay index when present", () => {
  const report = runResearchAudit();
  assert.ok(report.checkedFiles.some((file) => file.includes("phase20_dual_account_replay_index") || file.includes("kline_workspace")));
});

test("phase20 audit accepts research-only warning status", () => {
  const report = runResearchAudit();
  assert.ok(["PASS", "WARNING"].includes(report.status));
});

test("phase20 audit keeps next action explicit", () => {
  const report = runResearchAudit();
  assert.ok(report.nextRequiredActions.length > 0);
});

test("phase20 audit does not add live permission", () => {
  const report = runResearchAudit();
  assert.equal(report.blocked.some((item) => item.includes("live")), false);
});
