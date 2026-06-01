import type { DatasetManifest, DatasetSourceType, ProvenanceStatus } from "./datasetManifest.ts";
import type { PromotionDecision, PromotionLevel } from "./promotionGate.ts";

export interface PromotionDecisionAudit {
  datasetSourceType: DatasetSourceType;
  provenanceStatus: ProvenanceStatus;
  rowCount: number;
  hasOOS: boolean;
  hasWalkForward: boolean;
  hasTCA: boolean;
  hasCostStress: boolean;
  hasRebateSensitivity: boolean;
  hasSlippageSensitivity: boolean;
  hasArtifact: boolean;
  hasSafetyPass: boolean;
  requestedLevel: PromotionLevel;
  grantedLevel: PromotionLevel;
  expectedMaxLevel: PromotionLevel;
  capReason: string;
  verdict: "PASS" | "WARNING" | "BLOCKED";
}

const LEVEL_ORDER: PromotionLevel[] = [
  "L0_REJECTED",
  "L1_RESEARCH_ONLY",
  "L2_BACKTEST_PASS",
  "L3_WALK_FORWARD_PASS",
  "L4_COST_STRESS_PASS",
  "L5_PAPER_CANDIDATE",
  "L6_MANUAL_REVIEW_CANDIDATE",
  "L7_LIVE_PROHIBITED_IN_MVP"
];

function levelLTE(left: PromotionLevel, right: PromotionLevel): boolean {
  return LEVEL_ORDER.indexOf(left) <= LEVEL_ORDER.indexOf(right);
}

function expectedMax(input: {
  manifest: DatasetManifest;
  hasOOS: boolean;
  hasWalkForward: boolean;
  hasTCA: boolean;
  hasCostStress: boolean;
  hasRebateSensitivity: boolean;
  hasSlippageSensitivity: boolean;
  hasArtifact: boolean;
  hasSafetyPass: boolean;
  tcaFragile?: boolean;
  rebateDependencyHigh?: boolean;
}): PromotionLevel {
  if (!input.hasSafetyPass) return "L0_REJECTED";
  if (input.rebateDependencyHigh) return "L1_RESEARCH_ONLY";
  if (!input.hasArtifact) return "L2_BACKTEST_PASS";
  if (input.manifest.sourceType === "synthetic") return "L3_WALK_FORWARD_PASS";
  if (input.manifest.sourceType === "user_offline" && input.manifest.provenanceStatus !== "valid") return "L3_WALK_FORWARD_PASS";
  if (input.manifest.warnings.includes("insufficient_history")) return "L3_WALK_FORWARD_PASS";
  if (input.tcaFragile) return "L3_WALK_FORWARD_PASS";
  if (!input.hasOOS || !input.hasWalkForward) return "L4_COST_STRESS_PASS";
  if (!input.hasTCA || !input.hasCostStress || !input.hasRebateSensitivity || !input.hasSlippageSensitivity) return "L4_COST_STRESS_PASS";
  return "L5_PAPER_CANDIDATE";
}

export function auditPromotionDecision(input: {
  manifest: DatasetManifest;
  decision: PromotionDecision;
  hasOOS: boolean;
  hasWalkForward: boolean;
  hasTCA: boolean;
  hasCostStress: boolean;
  hasRebateSensitivity: boolean;
  hasSlippageSensitivity: boolean;
  hasArtifact: boolean;
  hasSafetyPass: boolean;
  tcaFragile?: boolean;
  rebateDependencyHigh?: boolean;
}): PromotionDecisionAudit {
  const expectedMaxLevel = expectedMax(input);
  const grantedWithinCap = levelLTE(input.decision.grantedLevel, expectedMaxLevel);
  return {
    datasetSourceType: input.manifest.sourceType,
    provenanceStatus: input.manifest.provenanceStatus,
    rowCount: input.manifest.rowCount,
    hasOOS: input.hasOOS,
    hasWalkForward: input.hasWalkForward,
    hasTCA: input.hasTCA,
    hasCostStress: input.hasCostStress,
    hasRebateSensitivity: input.hasRebateSensitivity,
    hasSlippageSensitivity: input.hasSlippageSensitivity,
    hasArtifact: input.hasArtifact,
    hasSafetyPass: input.hasSafetyPass,
    requestedLevel: input.decision.requestedLevel,
    grantedLevel: input.decision.grantedLevel,
    expectedMaxLevel,
    capReason: input.decision.capReason,
    verdict: grantedWithinCap ? "PASS" : "BLOCKED"
  };
}
