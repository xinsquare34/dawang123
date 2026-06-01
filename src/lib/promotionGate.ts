import type { DataQualityReport, LiveReadinessScore, PerformanceReport, SafetyStatus } from "./types.ts";
import type { ExperimentRecord } from "./experimentRegistry.ts";
import type { StrategyVersion } from "./strategyVersionRegistry.ts";
import type { TCAReport } from "./tca.ts";
import type { PortfolioRiskReport } from "./portfolioRisk.ts";
import type { DatasetManifest, DatasetPromotionCap } from "./datasetManifest.ts";

export type PromotionLevel =
  | "L0_REJECTED"
  | "L1_RESEARCH_ONLY"
  | "L2_BACKTEST_PASS"
  | "L3_WALK_FORWARD_PASS"
  | "L4_COST_STRESS_PASS"
  | "L5_PAPER_CANDIDATE"
  | "L6_MANUAL_REVIEW_CANDIDATE"
  | "L7_LIVE_PROHIBITED_IN_MVP";

export type PromotionCapReason =
  | "synthetic_dataset_cap"
  | "weak_provenance_cap"
  | "insufficient_history_cap"
  | "no_oos_cap"
  | "tca_fragile_cap"
  | "rebate_dependency_cap"
  | "missing_artifact_cap"
  | "mvp_live_prohibited"
  | "frontend_unverified_warning"
  | "missing_experiment_record"
  | "missing_strategy_version"
  | "safety_scan_not_pass";

export interface PromotionGateInput {
  dataQuality: DataQualityReport;
  strategyVersion?: StrategyVersion | null;
  experiment?: ExperimentRecord | null;
  backtest: PerformanceReport;
  walkForwardVerdict: "continue_validation" | "overfit" | "reject" | "needs_more_data";
  tca: TCAReport;
  portfolioRisk: PortfolioRiskReport;
  liveReadiness: LiveReadinessScore;
  safety: SafetyStatus;
  syntheticOnly: boolean;
  selfTradingPathDetected?: boolean;
  datasetManifests?: DatasetManifest[];
  artifactReportPresent?: boolean;
  safetyScanStatus?: "PASS" | "WARNING" | "BLOCKED";
  frontendBuildVerified?: boolean;
}

export interface PromotionGateResult {
  level: PromotionLevel;
  reasons: string[];
  nextRequiredActions: string[];
  liveAllowed: false;
}

export interface PromotionDecision {
  requestedLevel: PromotionLevel;
  grantedLevel: PromotionLevel;
  capReason: PromotionCapReason;
  blockingReasons: string[];
  missingRequirements: string[];
  nextRequiredActions: string[];
  uiReadiness: "verified" | "incomplete";
  warnings: PromotionCapReason[];
  liveAllowed: false;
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

function minLevel(left: PromotionLevel, right: PromotionLevel): PromotionLevel {
  return LEVEL_ORDER[Math.min(LEVEL_ORDER.indexOf(left), LEVEL_ORDER.indexOf(right))] ?? "L0_REJECTED";
}

function capFromDatasetManifest(manifest: DatasetManifest): { level: PromotionLevel; reason: PromotionCapReason } {
  if (manifest.sourceType === "synthetic") return { level: "L3_WALK_FORWARD_PASS", reason: "synthetic_dataset_cap" };
  if (manifest.sourceType === "user_offline" && manifest.provenanceStatus === "missing") return { level: "L2_BACKTEST_PASS", reason: "weak_provenance_cap" };
  if (manifest.sourceType === "user_offline" && manifest.provenanceStatus !== "valid") return { level: "L3_WALK_FORWARD_PASS", reason: "weak_provenance_cap" };
  if (manifest.warnings.includes("insufficient_history")) return { level: "L3_WALK_FORWARD_PASS", reason: "insufficient_history_cap" };
  if (manifest.promotionCap === "L5_PAPER_CANDIDATE") return { level: "L5_PAPER_CANDIDATE", reason: "mvp_live_prohibited" };
  if (manifest.promotionCap === "L4_COST_STRESS_PASS") return { level: "L4_COST_STRESS_PASS", reason: "no_oos_cap" };
  return { level: "L3_WALK_FORWARD_PASS", reason: "weak_provenance_cap" };
}

export function evaluatePromotionGate(input: PromotionGateInput): PromotionGateResult {
  const reasons: string[] = [];
  const nextRequiredActions: string[] = [];
  if (input.safety.blocked || input.selfTradingPathDetected) {
    return { level: "L0_REJECTED", reasons: ["safety_violation_or_self_trade_path"], nextRequiredActions: ["fix safety boundary before research continues"], liveAllowed: false };
  }
  if (!input.strategyVersion) reasons.push("missing_strategy_version");
  if (!input.experiment) reasons.push("missing_experiment_record");
  if (input.backtest.rebateDependencyScore > 0.5) reasons.push("rebate_dependent");
  if (input.dataQuality.verdict !== "pass") reasons.push("data_quality_not_pass");

  let level: PromotionLevel = "L1_RESEARCH_ONLY";
  if (reasons.includes("missing_strategy_version") || reasons.includes("missing_experiment_record")) {
    nextRequiredActions.push("register strategy version and experiment record");
    return { level, reasons, nextRequiredActions, liveAllowed: false };
  }
  if (input.backtest.netReturnAfterFunding > 0 && input.backtest.maxDrawdown <= 0.2 && input.backtest.tradeCount >= 50) level = "L2_BACKTEST_PASS";
  else nextRequiredActions.push("collect sufficient backtest sample and improve net performance");

  if (level === "L2_BACKTEST_PASS" && input.walkForwardVerdict === "continue_validation") level = "L3_WALK_FORWARD_PASS";
  else if (level === "L2_BACKTEST_PASS") reasons.push("walk_forward_not_passed");

  if (level === "L3_WALK_FORWARD_PASS" && input.tca.verdict === "pass" && input.tca.costFragility !== "fragile" && input.backtest.rebateDependencyScore <= 0.25) level = "L4_COST_STRESS_PASS";
  else if (level === "L3_WALK_FORWARD_PASS") reasons.push("cost_stress_or_rebate_dependency_not_passed");

  if (level === "L4_COST_STRESS_PASS" && input.portfolioRisk.riskVerdict === "pass" && !input.syntheticOnly) level = "L5_PAPER_CANDIDATE";
  else if (level === "L4_COST_STRESS_PASS" && input.syntheticOnly) {
    reasons.push("synthetic_only_caps_at_L3_for_paper_candidate");
    level = "L3_WALK_FORWARD_PASS";
  }

  if (level === "L5_PAPER_CANDIDATE" && input.liveReadiness.score > 85) level = "L6_MANUAL_REVIEW_CANDIDATE";
  if (input.liveReadiness.score > 92) reasons.push("L7_LIVE_PROHIBITED_IN_MVP");

  return {
    level,
    reasons,
    nextRequiredActions: nextRequiredActions.length > 0 ? nextRequiredActions : ["continue local validation and human review"],
    liveAllowed: false
  };
}

export function evaluatePromotionDecision(input: PromotionGateInput & { requestedLevel: PromotionLevel }): PromotionDecision {
  const base = evaluatePromotionGate(input);
  const blockingReasons = [...base.reasons];
  const missingRequirements: string[] = [];
  const warnings: PromotionCapReason[] = input.frontendBuildVerified ? [] : ["frontend_unverified_warning"];
  let cap: PromotionLevel = "L6_MANUAL_REVIEW_CANDIDATE";
  let capReason: PromotionCapReason = "mvp_live_prohibited";

  if (input.safetyScanStatus && input.safetyScanStatus !== "PASS") {
    return {
      requestedLevel: input.requestedLevel,
      grantedLevel: "L0_REJECTED",
      capReason: "safety_scan_not_pass",
      blockingReasons: ["safety_scan_not_pass"],
      missingRequirements: [],
      nextRequiredActions: ["resolve safety scan before research promotion"],
      uiReadiness: input.frontendBuildVerified ? "verified" : "incomplete",
      warnings,
      liveAllowed: false
    };
  }

  if (!input.experiment) {
    cap = minLevel(cap, "L1_RESEARCH_ONLY");
    capReason = "missing_experiment_record";
    missingRequirements.push("ExperimentRecord");
  }
  if (!input.strategyVersion) {
    cap = minLevel(cap, "L1_RESEARCH_ONLY");
    capReason = "missing_strategy_version";
    missingRequirements.push("StrategyVersion");
  }
  if (!input.artifactReportPresent) {
    cap = minLevel(cap, "L2_BACKTEST_PASS");
    capReason = "missing_artifact_cap";
    missingRequirements.push("ArtifactReport");
  }
  for (const manifest of input.datasetManifests ?? []) {
    const datasetCap = capFromDatasetManifest(manifest);
    cap = minLevel(cap, datasetCap.level);
    if (LEVEL_ORDER.indexOf(datasetCap.level) <= LEVEL_ORDER.indexOf(cap)) capReason = datasetCap.reason;
  }
  if (input.tca.costFragility === "fragile" || input.tca.verdict === "reject") {
    cap = minLevel(cap, "L3_WALK_FORWARD_PASS");
    capReason = "tca_fragile_cap";
    blockingReasons.push("tca_fragile_cap");
  }
  if (input.backtest.rebateDependencyScore > 0.5) {
    cap = minLevel(cap, "L1_RESEARCH_ONLY");
    capReason = "rebate_dependency_cap";
    blockingReasons.push("rebate_dependency_cap");
  }

  const grantedLevel = minLevel(minLevel(input.requestedLevel, base.level), cap);
  return {
    requestedLevel: input.requestedLevel,
    grantedLevel,
    capReason,
    blockingReasons,
    missingRequirements,
    nextRequiredActions: [
      ...base.nextRequiredActions,
      ...missingRequirements.map((item) => `provide ${item}`),
      ...(warnings.includes("frontend_unverified_warning") ? ["run local npm typecheck/build/dev verification"] : [])
    ],
    uiReadiness: input.frontendBuildVerified ? "verified" : "incomplete",
    warnings,
    liveAllowed: false
  };
}
