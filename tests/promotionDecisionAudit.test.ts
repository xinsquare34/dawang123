import test from "node:test";
import assert from "node:assert/strict";
import type { DatasetManifest } from "../src/lib/datasetManifest.ts";
import type { PromotionDecision } from "../src/lib/promotionGate.ts";
import { auditPromotionDecision } from "../src/lib/promotionDecisionAudit.ts";

function manifest(overrides: Partial<DatasetManifest> = {}): DatasetManifest {
  return {
    datasetId: "offline_valid",
    filename: "offline.csv",
    sha256: "sha",
    rowCount: 5000,
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceLabel: "user_offline_export",
    sourceType: "user_offline",
    exchangeLabel: "user_exchange",
    createdAt: new Date(0).toISOString(),
    importedAt: new Date(0).toISOString(),
    startTime: 1,
    endTime: 2,
    schemaType: "generic_ohlcv",
    dataQualityScore: 100,
    regimeCoverageSummary: "mixed",
    provenanceStatus: "valid",
    promotionCap: "L5_PAPER_CANDIDATE",
    warnings: [],
    ...overrides
  };
}

function decision(grantedLevel: PromotionDecision["grantedLevel"] = "L5_PAPER_CANDIDATE"): PromotionDecision {
  return {
    requestedLevel: "L5_PAPER_CANDIDATE",
    grantedLevel,
    capReason: "mvp_live_prohibited",
    blockingReasons: [],
    missingRequirements: [],
    nextRequiredActions: [],
    uiReadiness: "incomplete",
    warnings: ["frontend_unverified_warning"],
    liveAllowed: false
  };
}

const fullEvidence = {
  hasOOS: true,
  hasWalkForward: true,
  hasTCA: true,
  hasCostStress: true,
  hasRebateSensitivity: true,
  hasSlippageSensitivity: true,
  hasArtifact: true,
  hasSafetyPass: true
};

test("promotion decision audit allows valid offline evidence up to L5", () => {
  const audit = auditPromotionDecision({ manifest: manifest(), decision: decision("L5_PAPER_CANDIDATE"), ...fullEvidence });
  assert.equal(audit.expectedMaxLevel, "L5_PAPER_CANDIDATE");
  assert.equal(audit.verdict, "PASS");
});

test("promotion decision audit caps insufficient history at L3", () => {
  const audit = auditPromotionDecision({ manifest: manifest({ warnings: ["insufficient_history"] }), decision: decision("L5_PAPER_CANDIDATE"), ...fullEvidence });
  assert.equal(audit.expectedMaxLevel, "L3_WALK_FORWARD_PASS");
  assert.equal(audit.verdict, "BLOCKED");
});

test("promotion decision audit caps no OOS at L4", () => {
  const audit = auditPromotionDecision({ manifest: manifest(), decision: decision("L5_PAPER_CANDIDATE"), ...fullEvidence, hasOOS: false });
  assert.equal(audit.expectedMaxLevel, "L4_COST_STRESS_PASS");
  assert.equal(audit.verdict, "BLOCKED");
});

test("promotion decision audit caps fragile TCA at L3", () => {
  const audit = auditPromotionDecision({ manifest: manifest(), decision: decision("L4_COST_STRESS_PASS"), ...fullEvidence, tcaFragile: true });
  assert.equal(audit.expectedMaxLevel, "L3_WALK_FORWARD_PASS");
  assert.equal(audit.verdict, "BLOCKED");
});

test("promotion decision audit caps rebate dependency high at L1", () => {
  const audit = auditPromotionDecision({ manifest: manifest(), decision: decision("L3_WALK_FORWARD_PASS"), ...fullEvidence, rebateDependencyHigh: true });
  assert.equal(audit.expectedMaxLevel, "L1_RESEARCH_ONLY");
  assert.equal(audit.verdict, "BLOCKED");
});

test("promotion decision audit forces L0 when safety is not pass", () => {
  const audit = auditPromotionDecision({ manifest: manifest(), decision: decision("L1_RESEARCH_ONLY"), ...fullEvidence, hasSafetyPass: false });
  assert.equal(audit.expectedMaxLevel, "L0_REJECTED");
  assert.equal(audit.verdict, "BLOCKED");
});

test("promotion decision audit passes when granted level is within lower cap", () => {
  const audit = auditPromotionDecision({ manifest: manifest({ sourceType: "synthetic", promotionCap: "L3_WALK_FORWARD_PASS" }), decision: decision("L3_WALK_FORWARD_PASS"), ...fullEvidence });
  assert.equal(audit.expectedMaxLevel, "L3_WALK_FORWARD_PASS");
  assert.equal(audit.verdict, "PASS");
});
