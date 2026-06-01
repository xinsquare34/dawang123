import test from "node:test";
import assert from "node:assert/strict";
import { generateStrategyLabDossierJson, generateStrategyLabDossierMarkdown, validateStrategyLabDossier, type StrategyLabDossier } from "../src/lib/strategyLabDossier.ts";
import { validateSafetyBoundary } from "../src/lib/safety.ts";

function dossier(): StrategyLabDossier {
  return {
    dossierId: "d1",
    generatedAt: "2026-05-23T00:00:00.000Z",
    safetyStatus: validateSafetyBoundary(),
    localBuildGate: { npmInstallStatus: "not_run", typecheckStatus: "not_run", buildStatus: "not_run", devServerStatus: "not_run", frontendBuildVerified: false, frontendDevVerified: false, blockingReasons: [], warnings: [], verdict: "unverified", verificationSource: "none" },
    realDataGate: { candidateCount: 0, readyForTrialCount: 0, limitedTrialCount: 0, blockedCount: 0, hasAtLeastOneRealDataset: false, hasAtLeastThreeSymbols: false, hasAtLeastTwoTimeframes: false, readySymbols: [], readyTimeframes: [], verdict: "waiting_for_user_data", warnings: [] },
    strategyVersionId: "v1",
    featureStoreCoverageSummary: "coverage",
    entryLabSummary: "entry",
    exitLabSummary: "exit",
    matrixArtifacts: [],
    signalRegistryBridge: { expectedSignalCount: 0, recordedSignalCount: 0, rejectedSignalCount: 0, missingSignalCount: 0, bySignalType: {}, byRegime: {}, verdict: "pass", warnings: [] },
    failureMemoryBridge: { expectedFailureCount: 0, recordedFailureCount: 0, byCategory: {}, bySeverity: {}, missingFailureCount: 0, verdict: "pass", warnings: [] },
    knownLimitations: ["offline only"],
    requiredNextActions: ["provide data"],
    finalVerdict: "NEEDS_MORE_DATA"
  };
}

test("strategy lab dossier markdown contains required sections", () => {
  const markdown = generateStrategyLabDossierMarkdown(dossier());
  assert.ok(markdown.includes("## Entry Lab"));
  assert.ok(markdown.includes("## Paper Replay"));
});

test("strategy lab dossier states waiting for real data", () => {
  assert.ok(generateStrategyLabDossierMarkdown(dossier()).includes("No real user offline data was provided"));
});

test("strategy lab dossier JSON serializes", () => {
  assert.ok(generateStrategyLabDossierJson(dossier()).includes('"dossierId"'));
});

test("strategy lab dossier sanitizer removes prohibited words", () => {
  const markdown = generateStrategyLabDossierMarkdown({ ...dossier(), entryLabSummary: "BUY" });
  assert.equal(/\bBUY\b/.test(markdown), false);
});

test("strategy lab dossier validator passes clean markdown", () => {
  assert.equal(validateStrategyLabDossier({ markdown: generateStrategyLabDossierMarkdown(dossier()) }).verdict, "pass");
});
