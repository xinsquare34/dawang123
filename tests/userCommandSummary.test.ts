import test from "node:test";
import assert from "node:assert/strict";
import { buildUserCommandSummary, formatCommandsForDashboard, formatCommandsForDocs } from "../src/lib/userCommandSummary.ts";

test("user command summary starts with npm missing when npm unavailable", () => {
  const summary = buildUserCommandSummary({ npmAvailable: false });
  assert.equal(summary.status, "npm_missing");
  assert.ok(summary.blockedCommands.includes("npm install"));
});

test("user command summary reports build unverified when npm exists but build missing", () => {
  const summary = buildUserCommandSummary({ npmAvailable: true, localBuild: { frontendVerifiedByUser: false, uiReadiness: "incomplete", warnings: [], blockingReasons: [], nodeVersionRecorded: false, npmVersionRecorded: false, npmInstallRecorded: false, typecheckRecorded: false, buildRecorded: false, devRecorded: false } });
  assert.equal(summary.status, "build_unverified");
});

test("user command summary moves to single lab when one ready dataset exists", () => {
  const summary = buildUserCommandSummary({ npmAvailable: true, localBuild: { frontendVerifiedByUser: true, uiReadiness: "verified_by_user_report", warnings: [], blockingReasons: [], nodeVersionRecorded: true, npmVersionRecorded: true, npmInstallRecorded: true, typecheckRecorded: true, buildRecorded: true, devRecorded: true }, realDataGate: { candidateCount: 1, readyForTrialCount: 1, limitedTrialCount: 0, blockedCount: 0, hasAtLeastOneRealDataset: true, hasAtLeastThreeSymbols: false, hasAtLeastTwoTimeframes: false, readySymbols: ["BTCUSDT"], readyTimeframes: ["5m"], verdict: "single_dataset_ready", warnings: [] } });
  assert.equal(summary.status, "ready_for_single_lab");
});

test("user command summary docs formatter includes bash fence", () => {
  assert.match(formatCommandsForDocs(buildUserCommandSummary()), /```bash/);
});

test("user command summary dashboard formatter includes status", () => {
  assert.match(formatCommandsForDashboard(buildUserCommandSummary()), /npm_missing/);
});
