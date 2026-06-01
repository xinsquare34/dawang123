import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Phase27ExpandedPaperReplayReport } from "./phase27ExpandedPaperReplay.ts";

export type Phase28HumanReviewDecision = "approved_for_more_research" | "needs_more_data" | "rejected";

export interface Phase28HumanReviewItem {
  reviewId: string;
  check:
    | "rebate_dependency"
    | "overfit_risk"
    | "single_regime_risk"
    | "single_timeframe_risk"
    | "no_trade_overfiltering"
    | "failed_breakout_control"
    | "churn_risk"
    | "hedgecycle_pnl_accounting"
    | "promotion_cap"
    | "no_live_execution";
  status: "pass" | "warning" | "blocked";
  reviewer: "human_required";
  evidence: string[];
  requiredAction: string;
}

export interface Phase28HumanReviewReport {
  generatedAt: string;
  phase: "28";
  sourcePhase: "27";
  reviewItems: Phase28HumanReviewItem[];
  decision: Phase28HumanReviewDecision;
  promotionReviewLock: {
    maxAllowedStage: "more_research_only";
    approvedForLive: false;
    approvedForTestnet: false;
    codeScoreCannotOverrideHumanReview: true;
    reasons: string[];
  };
  allowPhase29And30: boolean;
  noLiveExecution: true;
}

export function buildPhase28HumanReviewReport(input: { phase27Report?: Phase27ExpandedPaperReplayReport; phase27Path?: string } = {}): Phase28HumanReviewReport {
  const phase27 = input.phase27Report ?? JSON.parse(readFileSync(input.phase27Path ?? "k线数据分析/indexes/phase27_expanded_paper_replay.json", "utf8")) as Phase27ExpandedPaperReplayReport;
  const items: Phase28HumanReviewItem[] = [
    {
      reviewId: "hr_rebate_dependency",
      check: "rebate_dependency",
      status: ["high", "extreme"].includes(phase27.rebateDependencyAudit.dependencyLevel) ? "blocked" : "pass",
      reviewer: "human_required",
      evidence: [`dependency=${phase27.rebateDependencyAudit.dependencyLevel}`, `verdict=${phase27.rebateDependencyAudit.verdict}`],
      requiredAction: "confirm_60pct_rebate_is_cost_scenario_not_alpha"
    },
    {
      reviewId: "hr_overfit_risk",
      check: "overfit_risk",
      status: phase27.expandedAudits.reasons.includes("profit_factor_loss_denominator_still_missing") ? "warning" : "pass",
      reviewer: "human_required",
      evidence: phase27.expandedAudits.reasons,
      requiredAction: "require_more_months_before_any_higher_promotion"
    },
    {
      reviewId: "hr_single_regime_risk",
      check: "single_regime_risk",
      status: phase27.expandedAudits.regime === "reject" ? "blocked" : "warning",
      reviewer: "human_required",
      evidence: [`regime=${phase27.expandedAudits.regime}`],
      requiredAction: "keep_failed_breakout_and_regime_monitoring_active"
    },
    {
      reviewId: "hr_single_timeframe_risk",
      check: "single_timeframe_risk",
      status: phase27.expandedAudits.timeframe === "diagnostic_only" ? "warning" : "pass",
      reviewer: "human_required",
      evidence: [`timeframe=${phase27.expandedAudits.timeframe}`],
      requiredAction: "do_not_treat_5m_as_primary_until_it_passes_separately"
    },
    {
      reviewId: "hr_no_trade",
      check: "no_trade_overfiltering",
      status: phase27.noTradeAudit.verdict === "overfiltered" ? "blocked" : "warning",
      reviewer: "human_required",
      evidence: [`noTradeRate=${phase27.noTradeAudit.noTradeRate}`, `verdict=${phase27.noTradeAudit.verdict}`],
      requiredAction: "monitor_no_trade_rate_and_missed_opportunity_risk"
    },
    {
      reviewId: "hr_failed_breakout",
      check: "failed_breakout_control",
      status: phase27.expandedAudits.regime === "reject" ? "blocked" : "pass",
      reviewer: "human_required",
      evidence: [`regime=${phase27.expandedAudits.regime}`],
      requiredAction: "failed_breakout_remains_no_trade"
    },
    {
      reviewId: "hr_churn",
      check: "churn_risk",
      status: ["high", "extreme"].includes(phase27.churnRiskAudit.churnRiskLevel) ? "blocked" : "pass",
      reviewer: "human_required",
      evidence: [`churn=${phase27.churnRiskAudit.churnRiskLevel}`, `verdict=${phase27.churnRiskAudit.verdict}`],
      requiredAction: "keep_anti_churn_gate"
    },
    {
      reviewId: "hr_pnl",
      check: "hedgecycle_pnl_accounting",
      status: phase27.hedgeCycleJournal.cycleCount > 0 ? "pass" : "blocked",
      reviewer: "human_required",
      evidence: [`cycleCount=${phase27.hedgeCycleJournal.cycleCount}`],
      requiredAction: "continue_using_hedgecycle_net_pnl_as_primary"
    },
    {
      reviewId: "hr_promotion_cap",
      check: "promotion_cap",
      status: phase27.expandedAudits.eligibility === "observe_only" ? "pass" : "warning",
      reviewer: "human_required",
      evidence: [`eligibility=${phase27.expandedAudits.eligibility}`],
      requiredAction: "cap_at_more_research_only"
    },
    {
      reviewId: "hr_no_live",
      check: "no_live_execution",
      status: phase27.noLiveExecution ? "pass" : "blocked",
      reviewer: "human_required",
      evidence: [`noLiveExecution=${String(phase27.noLiveExecution)}`],
      requiredAction: "do_not_enable_live"
    }
  ];
  const hasBlocked = items.some((item) => item.status === "blocked");
  const decision: Phase28HumanReviewDecision = hasBlocked ? "rejected"
    : phase27.allowPhase28 ? "approved_for_more_research"
      : "needs_more_data";
  return {
    generatedAt: new Date().toISOString(),
    phase: "28",
    sourcePhase: "27",
    reviewItems: items,
    decision,
    promotionReviewLock: {
      maxAllowedStage: "more_research_only",
      approvedForLive: false,
      approvedForTestnet: false,
      codeScoreCannotOverrideHumanReview: true,
      reasons: [
        "human_review_cannot_approve_live",
        "testnet_requires_separate_safety_dry_run",
        "profit_factor_loss_denominator_still_requires_monitoring"
      ]
    },
    allowPhase29And30: decision === "approved_for_more_research",
    noLiveExecution: true
  };
}

export function generatePhase28HumanReviewDossier(report: Phase28HumanReviewReport): string {
  return `# Phase 28 Human Review Workbench Re-Approval

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Human review is required before any further operational readiness work. Code scores cannot approve live execution.

## Review Items
${report.reviewItems.map((item) => `- ${item.check}: status=${item.status}, evidence=${item.evidence.join("; ")}, requiredAction=${item.requiredAction}`).join("\n")}

## Decision
${report.decision}.

## Promotion Review Lock
Max allowed stage: ${report.promotionReviewLock.maxAllowedStage}.
Approved for testnet: ${String(report.promotionReviewLock.approvedForTestnet)}.
Approved for live: ${String(report.promotionReviewLock.approvedForLive)}.
Code score cannot override human review: ${String(report.promotionReviewLock.codeScoreCannotOverrideHumanReview)}.

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase28HumanReviewArtifacts(report = buildPhase28HumanReviewReport()): Phase28HumanReviewReport {
  mkdirSync("k线数据分析/indexes", { recursive: true });
  mkdirSync("k线数据分析/dossiers", { recursive: true });
  const phase22CompatibleItems = {
    items: report.reviewItems.map((item) => ({
      reviewId: item.reviewId,
      createdAt: report.generatedAt,
      checkId: item.check === "promotion_cap" ? "promotion_restriction" : item.check,
      question: `Phase 28 review check: ${item.check}`,
      evidence: item.evidence,
      decision: item.status === "blocked" ? "rejected" : item.status === "warning" ? "needs_more_data" : "approved_for_more_research",
      reasons: [item.requiredAction],
      requiredActions: [item.requiredAction]
    }))
  };
  const phase22CompatibleDossier = {
    dossierId: "phase28_human_review_dossier",
    generatedAt: report.generatedAt,
    conclusion: report.decision,
    items: phase22CompatibleItems.items,
    noLiveExecution: true,
    forbiddenConclusions: ["approved_for_live"],
    requiredNextActions: report.promotionReviewLock.reasons
  };
  const phase22CompatibleLock = {
    lockId: "phase28_promotion_review_lock",
    generatedAt: report.generatedAt,
    locked: true,
    maxAllowedConclusion: report.decision,
    allowedConclusions: ["approved_for_more_research", "needs_more_data", "rejected"],
    forbiddenConclusions: ["approved_for_live"],
    canApproveLive: false,
    canConnectApi: false,
    canSubmitOrder: false,
    reasons: report.promotionReviewLock.reasons
  };
  writeFileSync("k线数据分析/indexes/human_review_items.json", `${JSON.stringify(phase22CompatibleItems, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/promotion_review_lock.json", `${JSON.stringify(phase22CompatibleLock, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase28_human_review_report.json", `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync("k线数据分析/dossiers/human_review_dossier.md", generatePhase28HumanReviewDossier(report));
  writeFileSync("k线数据分析/dossiers/human_review_dossier.json", `${JSON.stringify(phase22CompatibleDossier, null, 2)}\n`);
  return report;
}
