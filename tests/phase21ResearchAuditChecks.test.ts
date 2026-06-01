import test from "node:test";
import assert from "node:assert/strict";
import { runResearchAudit } from "../src/lib/auditResearch.ts";
import { runPhase21ExpandedReplay, runPhase21ExpandedReaudit, writePhase21ExpandedDownloadPlan, buildPhase21ExpandedDownloadPlan } from "../src/lib/phase21ExpandedPaperReplay.ts";
import { writePhase21ExpandedPaperReplayDossier } from "../src/lib/phase21ExpandedPaperReplayDossier.ts";

test("phase21 audit has no blocked after dossier generation", () => {
  writePhase21ExpandedDownloadPlan(buildPhase21ExpandedDownloadPlan(["2026-02"]));
  runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  runPhase21ExpandedReaudit();
  writePhase21ExpandedPaperReplayDossier();
  assert.notEqual(runResearchAudit().status, "BLOCKED");
});

test("phase21 audit checked files include kline workspace", () => {
  assert.ok(runResearchAudit().checkedFiles.some((file) => file.includes("kline_workspace")));
});

test("phase21 audit preserves warning or pass status", () => {
  assert.ok(["PASS", "WARNING"].includes(runResearchAudit().status));
});

test("phase21 audit does not report live blocked path", () => {
  assert.equal(runResearchAudit().blocked.some((item) => item.includes("live")), false);
});

test("phase21 audit keeps next actions", () => {
  assert.ok(runResearchAudit().nextRequiredActions.length > 0);
});

test("phase21 audit warnings are arrays", () => {
  assert.ok(Array.isArray(runResearchAudit().warnings));
});

test("phase21 audit blocking reasons are arrays", () => {
  assert.ok(Array.isArray(runResearchAudit().blockingReasons));
});

test("phase21 audit tracks checked files", () => {
  assert.ok(runResearchAudit().checkedFiles.length > 0);
});

test("phase21 audit allows legacy user offline warning", () => {
  const report = runResearchAudit();
  assert.equal(report.blocked.includes("legacy_user_offline_empty_info"), false);
});

test("phase21 audit remains research-only compatible", () => {
  const report = runResearchAudit();
  assert.equal(report.blocked.some((item) => item.includes("testnet") || item.includes("mainnet")), false);
});

