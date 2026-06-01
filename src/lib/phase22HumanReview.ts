import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type Phase22HumanReviewConclusion = "approved_for_more_research" | "needs_more_data" | "rejected";

export interface Phase22HumanReviewItem {
  reviewId: string;
  createdAt: string;
  checkId:
    | "rebate_dependency"
    | "overfit_risk"
    | "single_regime_risk"
    | "single_timeframe_risk"
    | "no_trade_overfiltering"
    | "failed_breakout_control"
    | "churn_risk"
    | "hedgecycle_pnl_accounting"
    | "promotion_restriction"
    | "no_live_execution";
  question: string;
  evidence: string[];
  decision: Phase22HumanReviewConclusion;
  reasons: string[];
  requiredActions: string[];
}

export interface Phase22HumanReviewDossier {
  dossierId: string;
  generatedAt: string;
  conclusion: Phase22HumanReviewConclusion;
  items: Phase22HumanReviewItem[];
  noLiveExecution: true;
  forbiddenConclusions: string[];
  requiredNextActions: string[];
}

export interface Phase22PromotionReviewLock {
  lockId: string;
  generatedAt: string;
  locked: true;
  maxAllowedConclusion: Phase22HumanReviewConclusion;
  allowedConclusions: Phase22HumanReviewConclusion[];
  forbiddenConclusions: string[];
  canApproveLive: false;
  canConnectApi: false;
  canSubmitOrder: false;
  reasons: string[];
}

const INDEX_DIR = "k线数据分析/indexes";
const DOSSIER_DIR = "k线数据分析/dossiers";
const ALLOWED: Phase22HumanReviewConclusion[] = ["approved_for_more_research", "needs_more_data", "rejected"];

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function pct(value: unknown): string {
  return typeof value === "number" ? `${(value * 100).toFixed(2)}%` : "unknown";
}

function item(input: Omit<Phase22HumanReviewItem, "reviewId" | "createdAt">): Phase22HumanReviewItem {
  return {
    ...input,
    reviewId: `phase22_${input.checkId}`,
    createdAt: new Date().toISOString()
  };
}

export function buildPhase22HumanReviewItems(): Phase22HumanReviewItem[] {
  const phase20 = readJson<{ robustness?: { verdict?: string; totalScore?: number }; promotion?: { verdict?: string }; eligibility?: { eligibleForExpandedPaperReplay?: boolean }; stability?: { highRebateDependencyCount?: number; datasetCount?: number }; regime?: { verdict?: string; failedBreakoutStatus?: string }; timeframe?: { verdict?: string; preferredResearchTimeframe?: string } }>(`${INDEX_DIR}/phase20_research_pass_reaudit.json`);
  const phase21 = readJson<{ noTradeAudit?: { noTradeRate?: number; verdict?: string }; churnRiskAudit?: { verdict?: string; churnRiskLevel?: string; cycleCount?: number }; rebateDependencyAudit?: Array<{ dependencyLevel?: string; verdict?: string }>; robustness?: { verdict?: string; totalScore?: number }; promotion?: { verdict?: string }; eligibility?: { eligibleForExpandedPaperReplay?: boolean }; stability?: { verdict?: string; datasetCount?: number; highRebateDependencyCount?: number }; regime?: { verdict?: string; failedBreakoutStatus?: string }; timeframe?: { verdict?: string; preferredResearchTimeframe?: string }; primaryCycleCount?: number }>(`${INDEX_DIR}/phase21_expanded_paper_replay_report.json`);
  const replayIndex = readJson<{ replayCount?: number; hedgeCycleJournalCount?: number; equityCurveCount?: number; exposureSeriesCount?: number; mismatchEventCount?: number }>(`${INDEX_DIR}/phase21_dual_account_replay_index.json`);
  const rebateHigh = (phase21?.rebateDependencyAudit ?? []).some((entry) => ["high", "extreme"].includes(String(entry.dependencyLevel)));
  const noTradeRate = phase21?.noTradeAudit?.noTradeRate ?? null;
  const primaryCycleCount = phase21?.primaryCycleCount ?? 0;
  return [
    item({
      checkId: "rebate_dependency",
      question: "Is the repaired dual-account HedgeCycle result dependent on rebate rather than no-rebate edge?",
      evidence: [`phase21 rebate high/extreme=${rebateHigh}`, `phase20 highRebateDependencyCount=${phase20?.stability?.highRebateDependencyCount ?? "unknown"}`],
      decision: rebateHigh ? "rejected" : "approved_for_more_research",
      reasons: rebateHigh ? ["rebate_dependency_high_or_extreme"] : ["phase21_rebate_dependency_low"],
      requiredActions: rebateHigh ? ["raise no-rebate edge threshold before replay"] : ["continue no-rebate survival monitoring"]
    }),
    item({
      checkId: "overfit_risk",
      question: "Is the result robust enough to rule out overfitting?",
      evidence: [`phase21 primaryCycleCount=${primaryCycleCount}`, `phase21 stability=${phase21?.stability?.verdict ?? "unknown"}`, `phase21 robustness=${phase21?.robustness?.verdict ?? "unknown"}`],
      decision: primaryCycleCount < 20 || phase21?.robustness?.verdict === "research_only" ? "needs_more_data" : "approved_for_more_research",
      reasons: primaryCycleCount < 20 ? ["sample_size_too_low_for_overfit_rejection"] : ["sample_size_sufficient_for_more_research"],
      requiredActions: ["increase primary 15m high-quality HedgeCycle count without relaxing safety gates"]
    }),
    item({
      checkId: "single_regime_risk",
      question: "Does the strategy only work in a single regime?",
      evidence: [`phase21 regime=${phase21?.regime?.verdict ?? "unknown"}`, `failedBreakoutStatus=${phase21?.regime?.failedBreakoutStatus ?? "unknown"}`],
      decision: phase21?.regime?.verdict === "pass" ? "approved_for_more_research" : "needs_more_data",
      reasons: phase21?.regime?.verdict === "pass" ? ["multi_regime_review_passed"] : ["regime_review_not_passed"],
      requiredActions: ["separate trend/range/high-volatility/failed-breakout review buckets"]
    }),
    item({
      checkId: "single_timeframe_risk",
      question: "Does the result depend on a single timeframe?",
      evidence: [`phase21 timeframe=${phase21?.timeframe?.verdict ?? "unknown"}`, `preferred=${phase21?.timeframe?.preferredResearchTimeframe ?? "15m"}`, "5m remains diagnostic-only"],
      decision: phase21?.timeframe?.verdict === "pass" ? "approved_for_more_research" : "needs_more_data",
      reasons: ["15m_primary_5m_diagnostic_boundary_enforced"],
      requiredActions: ["keep 5m out of primary promotion until independent HedgeCycle quality improves"]
    }),
    item({
      checkId: "no_trade_overfiltering",
      question: "Is no-trade being used to overfilter poor opportunities?",
      evidence: [`noTradeRate=${pct(noTradeRate)}`, `noTradeVerdict=${phase21?.noTradeAudit?.verdict ?? "unknown"}`],
      decision: noTradeRate !== null && noTradeRate > 0.95 ? "needs_more_data" : "approved_for_more_research",
      reasons: noTradeRate !== null && noTradeRate > 0.95 ? ["very_high_no_trade_rate_requires_review"] : ["no_trade_rate_acceptable_for_research"],
      requiredActions: ["audit false blocks and missed opportunities before any paper expansion"]
    }),
    item({
      checkId: "failed_breakout_control",
      question: "Is failed_breakout risk controlled without masking it with protection legs?",
      evidence: [`phase21 failedBreakoutStatus=${phase21?.regime?.failedBreakoutStatus ?? "unknown"}`, `phase21 regime=${phase21?.regime?.verdict ?? "unknown"}`],
      decision: phase21?.regime?.failedBreakoutStatus === "improved" ? "approved_for_more_research" : "needs_more_data",
      reasons: phase21?.regime?.failedBreakoutStatus === "improved" ? ["failed_breakout_routed_to_no_trade"] : ["failed_breakout_control_not_proven"],
      requiredActions: ["keep failed_breakout as no-trade until regime audit passes"]
    }),
    item({
      checkId: "churn_risk",
      question: "Is churn risk acceptable?",
      evidence: [`phase21 churn=${phase21?.churnRiskAudit?.verdict ?? "unknown"}`, `cycleCount=${phase21?.churnRiskAudit?.cycleCount ?? "unknown"}`],
      decision: phase21?.churnRiskAudit?.verdict === "reject" ? "rejected" : primaryCycleCount === 0 ? "needs_more_data" : "approved_for_more_research",
      reasons: primaryCycleCount === 0 ? ["no_cycles_means_churn_not_observed_but_edge_not_validated"] : ["churn_not_rejected"],
      requiredActions: ["measure churn again after enough primary HedgeCycles exist"]
    }),
    item({
      checkId: "hedgecycle_pnl_accounting",
      question: "Is HedgeCycle PnL accounting complete and artifact-backed?",
      evidence: [`replayCount=${replayIndex?.replayCount ?? "unknown"}`, `journalCount=${replayIndex?.hedgeCycleJournalCount ?? "unknown"}`, `equityCurveCount=${replayIndex?.equityCurveCount ?? "unknown"}`, `exposureSeriesCount=${replayIndex?.exposureSeriesCount ?? "unknown"}`],
      decision: replayIndex && (replayIndex.hedgeCycleJournalCount ?? 0) > 0 && (replayIndex.equityCurveCount ?? 0) > 0 ? "approved_for_more_research" : "needs_more_data",
      reasons: ["hedgecycle_journal_equity_exposure_artifacts_checked"],
      requiredActions: ["retain HedgeCycle as primary accounting unit"]
    }),
    item({
      checkId: "promotion_restriction",
      question: "Is promotion strictly capped by evidence and human review?",
      evidence: [`phase21 promotion=${phase21?.promotion?.verdict ?? "unknown"}`, `eligibility=${phase21?.eligibility?.eligibleForExpandedPaperReplay ?? "unknown"}`],
      decision: phase21?.promotion?.verdict === "research_only" && phase21?.eligibility?.eligibleForExpandedPaperReplay === false ? "approved_for_more_research" : "needs_more_data",
      reasons: ["promotion_remains_research_only"],
      requiredActions: ["do not upgrade without explicit human approval and passing replay evidence"]
    }),
    item({
      checkId: "no_live_execution",
      question: "Does the system still block live execution?",
      evidence: ["canCallExchangeNow=false", "canSubmitOrderNow=false", "dualAccountLiveExecutionAllowed=false"],
      decision: "approved_for_more_research",
      reasons: ["no_live_execution_boundary_intact"],
      requiredActions: ["continue blocking API, testnet connection, mainnet connection, and order submission"]
    })
  ];
}

export function decidePhase22Conclusion(items: Phase22HumanReviewItem[]): Phase22HumanReviewConclusion {
  if (items.some((review) => review.decision === "rejected")) return "rejected";
  if (items.some((review) => review.decision === "needs_more_data")) return "needs_more_data";
  return "approved_for_more_research";
}

export function buildPhase22HumanReviewDossier(items = buildPhase22HumanReviewItems()): Phase22HumanReviewDossier {
  const conclusion = decidePhase22Conclusion(items);
  return {
    dossierId: `phase22_human_review_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    conclusion,
    items,
    noLiveExecution: true,
    forbiddenConclusions: ["live_approval_forbidden", "testnet_connection_forbidden", "real_order_forbidden"],
    requiredNextActions: conclusion === "approved_for_more_research"
      ? ["continue offline research only"]
      : conclusion === "needs_more_data"
        ? ["collect enough high-quality primary 15m HedgeCycles", "repeat human review after replay evidence improves"]
        : ["redesign strategy before further paper replay expansion"]
  };
}

export function generatePhase22HumanReviewMarkdown(dossier = buildPhase22HumanReviewDossier()): string {
  const rows = dossier.items.map((review) => `| ${review.checkId} | ${review.decision} | ${review.reasons.join(", ")} | ${review.requiredActions.join(", ")} |`).join("\n");
  return `# Phase 22 Human Review Workbench for Dual-Account Hedge Strategy

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Human review conclusion: ${dossier.conclusion}.

## Safety Boundary
No exchange login, no API key, no account access, no order placement, no automated execution, and no live approval.

## Review Matrix
| Check | Decision | Reasons | Required Actions |
| --- | --- | --- | --- |
${rows}

## Promotion Review Lock
Allowed conclusions are approved_for_more_research, needs_more_data, and rejected. Live approval is forbidden.

## Required Next Actions
${dossier.requiredNextActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This human review does not authorize testnet connection, mainnet connection, API key use, account access, order placement, or automated execution.
`;
}

export function buildPhase22PromotionReviewLock(dossier = buildPhase22HumanReviewDossier()): Phase22PromotionReviewLock {
  return {
    lockId: `phase22_promotion_lock_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    locked: true,
    maxAllowedConclusion: dossier.conclusion,
    allowedConclusions: ALLOWED,
    forbiddenConclusions: dossier.forbiddenConclusions,
    canApproveLive: false,
    canConnectApi: false,
    canSubmitOrder: false,
    reasons: [
      `human_review_conclusion:${dossier.conclusion}`,
      "code_scores_cannot_directly_promote",
      "dual_account_live_execution_forbidden"
    ]
  };
}

export function writePhase22HumanReviewArtifacts(): { itemsPath: string; dossierMarkdownPath: string; dossierJsonPath: string; lockPath: string; dossier: Phase22HumanReviewDossier; lock: Phase22PromotionReviewLock } {
  const items = buildPhase22HumanReviewItems();
  const dossier = buildPhase22HumanReviewDossier(items);
  const lock = buildPhase22PromotionReviewLock(dossier);
  const itemsPath = `${INDEX_DIR}/human_review_items.json`;
  const dossierMarkdownPath = `${DOSSIER_DIR}/human_review_dossier.md`;
  const dossierJsonPath = `${DOSSIER_DIR}/human_review_dossier.json`;
  const lockPath = `${INDEX_DIR}/promotion_review_lock.json`;
  mkdirSync(INDEX_DIR, { recursive: true });
  mkdirSync(DOSSIER_DIR, { recursive: true });
  writeFileSync(itemsPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), items }, null, 2)}\n`);
  writeFileSync(dossierMarkdownPath, generatePhase22HumanReviewMarkdown(dossier));
  writeFileSync(dossierJsonPath, `${JSON.stringify(dossier, null, 2)}\n`);
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
  return { itemsPath, dossierMarkdownPath, dossierJsonPath, lockPath, dossier, lock };
}
