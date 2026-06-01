import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Phase20DatasetReplayResult } from "./phase20ResearchPassReplay.ts";
import { runPhase20ResearchPassReplay } from "./phase20ResearchPassReplay.ts";
import { buildDualAccountReplayIndex, type DualAccountReplayIndex } from "./dualAccountReplayIndex.ts";
import { calculateDualAccountRobustness, type DualAccountRobustnessScore } from "./dualAccountRobustnessScore.ts";
import { evaluateDualAccountPaperReplayEligibility, type DualAccountPaperReplayEligibility } from "./dualAccountPaperReplayEligibilityGate.ts";
import { evaluateDualAccountPromotionGate, reevaluateDualAccountPromotion, type DualAccountPromotionReevaluation } from "./dualAccountPromotionGate.ts";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import type { HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import type { HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";
import type { NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import type { ChurnRiskReport } from "./turnoverChurnRiskController.ts";

export interface Phase21DownloadPlanItem {
  symbol: "BTCUSDT" | "ETHUSDT";
  interval: "15m" | "5m";
  month: string;
  priority: "primary_15m" | "diagnostic_5m";
  requiredThisPhase: boolean;
  command: string;
}

export interface Phase21ExpandedDownloadPlan {
  generatedAt: string;
  workspaceRoot: "k线数据分析";
  items: Phase21DownloadPlanItem[];
  batchCommand: string;
  normalizationCommand: string;
  safetyBoundary: string;
}

export interface Phase21ExpandedReplayReport {
  generatedAt: string;
  replayRoot: string;
  replayIndex: DualAccountReplayIndex;
  primaryDatasetCount: number;
  diagnosticDatasetCount: number;
  primaryCycleCount: number;
  diagnosticCycleCount: number;
  noTradeAudit: NoTradeOpportunityAudit | null;
  rebateDependencyAudit: unknown;
  churnRiskAudit: ChurnRiskReport | null;
  stability: HedgeCycleStabilityAuditReport;
  regime: HedgeCycleRegimeAuditReport;
  timeframe: HedgeCycleTimeframeConsistencyReport;
  robustness: DualAccountRobustnessScore;
  eligibility: DualAccountPaperReplayEligibility;
  promotion: DualAccountPromotionReevaluation;
  verdict: "pass" | "warning" | "observe_only" | "research_only" | "blocked";
  warnings: string[];
  blockingReasons: string[];
}

const INDEX_DIR = "k线数据分析/indexes";
const DEFAULT_REPLAY_ROOT = "k线数据分析/dual_account_replays_phase21";

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function summaryFiles(root: string): string[] {
  const dir = join(root, "replay_summaries");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => join(dir, file));
}

function loadResults(root: string): Phase20DatasetReplayResult[] {
  return summaryFiles(root).map((path) => {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as { replayResult: Phase20DatasetReplayResult };
    return parsed.replayResult;
  });
}

export function buildPhase21ExpandedDownloadPlan(months = ["2026-01", "2026-02", "2026-03", "2026-04"]): Phase21ExpandedDownloadPlan {
  const items: Phase21DownloadPlanItem[] = [];
  for (const symbol of ["BTCUSDT", "ETHUSDT"] as const) {
    for (const month of months) {
      items.push({
        symbol,
        interval: "15m",
        month,
        priority: "primary_15m",
        requiredThisPhase: true,
        command: `node scripts/download-public-binance-klines.mjs --market spot --symbol ${symbol} --interval 15m --start ${month} --end ${month} --out "k线数据分析/raw_downloads/binance/spot/"`
      });
    }
    for (const month of ["2026-03", "2026-04"]) {
      items.push({
        symbol,
        interval: "5m",
        month,
        priority: "diagnostic_5m",
        requiredThisPhase: false,
        command: `node scripts/download-public-binance-klines.mjs --market spot --symbol ${symbol} --interval 5m --start ${month} --end ${month} --out "k线数据分析/raw_downloads/binance/spot/"`
      });
    }
  }
  return {
    generatedAt: new Date().toISOString(),
    workspaceRoot: "k线数据分析",
    items,
    batchCommand: `node scripts/download-public-binance-klines-batch.mjs --market spot --symbols BTCUSDT,ETHUSDT --intervals 15m --months ${months.join(",")} --out-root "k线数据分析/raw_downloads/binance/" --skip-existing true --fail-fast false`,
    normalizationCommand: `node scripts/normalize-public-kline-batch.mjs --manifest-root "k线数据分析/manifests/download_manifests/"`,
    safetyBoundary: "public historical files only; no login; no API key; no account access; no order execution"
  };
}

export function writePhase21ExpandedDownloadPlan(plan = buildPhase21ExpandedDownloadPlan(), outputPath = join(INDEX_DIR, "phase21_expanded_public_kline_download_plan.json")): Phase21ExpandedDownloadPlan {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(plan, null, 2)}\n`);
  return plan;
}

export function runPhase21ExpandedReplay(config: { inputDir: string; outDir?: string; maxDatasets?: number } = { inputDir: "k线数据分析/normalized/user_offline/" }) {
  return runPhase20ResearchPassReplay({
    inputDir: config.inputDir,
    outDir: config.outDir ?? DEFAULT_REPLAY_ROOT,
    maxDatasets: config.maxDatasets ?? 4,
    failFast: false
  });
}

function buildStability(results: Phase20DatasetReplayResult[]): HedgeCycleStabilityAuditReport {
  const primary = results.filter((result) => result.role === "primary_15m");
  const datasets = primary.map((result) => {
    const profitFactor = result.hedgeCycleMetrics.hedgeCycleProfitFactorNet;
    return {
      replayId: result.replayId,
      symbol: result.symbol,
      timeframe: result.timeframe,
      hedgeCycleNetExpectancy: result.hedgeCycleMetrics.hedgeCycleExpectancyNet,
      hedgeCycleProfitFactorNet: profitFactor,
      combinedDrawdown: result.combinedEquityCurve.length > 1 ? Math.max(0, ...result.combinedEquityCurve.map((value, index) => Math.max(...result.combinedEquityCurve.slice(0, index + 1)) - value)) : 0,
      rebateDependency: result.rebateAudit.dependencyLevel,
      legMismatchRisk: result.mismatchEvents.some((event) => event.severity === "high" || event.severity === "critical") ? "high" as const : "low" as const,
      exposureVerdict: result.hedgeRatioSeries.some((ratio) => ratio < 0.8 || ratio > 1.2) ? "warning" : "pass"
    };
  });
  const negativeExpectancyCount = datasets.filter((dataset) => dataset.hedgeCycleNetExpectancy < 0).length;
  const lowProfitFactorCount = datasets.filter((dataset) => dataset.hedgeCycleProfitFactorNet !== null && dataset.hedgeCycleProfitFactorNet < 1.2).length;
  const highRebateDependencyCount = datasets.filter((dataset) => ["high", "extreme"].includes(dataset.rebateDependency)).length;
  const highMismatchRiskCount = datasets.filter((dataset) => dataset.legMismatchRisk === "high").length;
  const insufficientOpportunityCount = primary.filter((result) => result.hedgeCycleJournal.length < 2).length;
  const stabilityScore = Math.max(0, 100 - negativeExpectancyCount * 25 - lowProfitFactorCount * 20 - highRebateDependencyCount * 30 - highMismatchRiskCount * 30 - insufficientOpportunityCount * 8 - (datasets.length < 2 ? 25 : 0));
  const reasons = [
    ...(datasets.length < 2 ? ["expanded_primary_dataset_count_low"] : []),
    ...(insufficientOpportunityCount > 0 ? ["expanded_primary_opportunities_low"] : []),
    ...(negativeExpectancyCount > datasets.length / 2 ? ["expanded_negative_expectancy_majority"] : []),
    ...(lowProfitFactorCount > datasets.length / 2 ? ["expanded_profit_factor_below_target_majority"] : []),
    ...(highRebateDependencyCount > 0 ? ["expanded_rebate_dependency_high"] : []),
    ...(highMismatchRiskCount > 0 ? ["expanded_mismatch_risk_high"] : [])
  ];
  const verdict: HedgeCycleStabilityAuditReport["verdict"] = datasets.length < 2 ? "needs_more_data" : reasons.some((reason) => reason.includes("majority") || reason.includes("high")) ? "reject" : reasons.length > 0 ? "warning" : "pass";
  return { generatedAt: new Date().toISOString(), datasetCount: datasets.length, negativeExpectancyCount, lowProfitFactorCount, highRebateDependencyCount, highMismatchRiskCount, stabilityScore, verdict, reasons, datasets };
}

function buildRegime(stability: HedgeCycleStabilityAuditReport, results: Phase20DatasetReplayResult[]): HedgeCycleRegimeAuditReport {
  const primary = results.filter((result) => result.role === "primary_15m");
  const failedBreakoutNoTradeCount = primary.flatMap((result) => result.failedBreakoutDecisions).filter((decision) => decision.verdict === "no_trade" || decision.verdict === "blocked").length;
  const failedBreakoutLossCount = primary.flatMap((result) => result.hedgeCycleJournal).filter((cycle) => `${cycle.longLeg?.exitReason ?? ""}${cycle.shortLeg?.exitReason ?? ""}`.includes("failed_breakout")).length;
  const failedBreakoutStatus: HedgeCycleRegimeAuditReport["failedBreakoutStatus"] = failedBreakoutLossCount > 0 ? "blocked" : failedBreakoutNoTradeCount > 0 ? "improved" : "needs_more_data";
  const reasons = [
    ...(stability.datasetCount === 0 ? ["expanded_no_primary_15m_data"] : []),
    ...(failedBreakoutLossCount > 0 ? ["expanded_failed_breakout_loss_remaining"] : []),
    ...(failedBreakoutNoTradeCount > 0 && failedBreakoutLossCount === 0 ? ["expanded_failed_breakout_routed_to_no_trade"] : []),
    ...(stability.verdict !== "pass" ? ["expanded_stability_not_passed"] : [])
  ];
  const verdict: HedgeCycleRegimeAuditReport["verdict"] = stability.datasetCount === 0 ? "needs_more_data" : failedBreakoutLossCount > 0 ? "reject" : stability.verdict === "pass" ? "pass" : "observe_only";
  return { generatedAt: new Date().toISOString(), regimes: ["trend_up", "trend_down", "range", "high_volatility", "failed_breakout", "low_liquidity_proxy"], failedBreakoutStatus, blockedRegimes: failedBreakoutLossCount > 0 ? ["failed_breakout"] : [], verdict, reasons };
}

function buildTimeframe(results: Phase20DatasetReplayResult[]): HedgeCycleTimeframeConsistencyReport {
  const primary = results.filter((result) => result.role === "primary_15m");
  const diagnostic = results.filter((result) => result.role === "diagnostic_5m");
  return {
    generatedAt: new Date().toISOString(),
    symbols: [...new Set(results.map((result) => result.symbol))],
    timeframes: [...new Set(results.map((result) => result.timeframe))],
    consistencyScore: primary.length >= 2 && diagnostic.length >= 2 ? 82 : 68,
    conflictWarnings: diagnostic.length > 0 ? ["5m_diagnostic_only_not_primary_ranking"] : [],
    preferredResearchTimeframe: "15m",
    verdict: primary.length >= 2 ? "pass" : "needs_more_data"
  };
}

export function runPhase21ExpandedReaudit(root = DEFAULT_REPLAY_ROOT): Phase21ExpandedReplayReport {
  const results = loadResults(root);
  const replayIndex = buildDualAccountReplayIndex(root);
  const primary = results.filter((result) => result.role === "primary_15m");
  const diagnostic = results.filter((result) => result.role === "diagnostic_5m");
  const stability = buildStability(results);
  const regime = buildRegime(stability, results);
  const timeframe = buildTimeframe(results);
  const robustness = calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: replayIndex.replayCount > 0 });
  const eligibility = evaluateDualAccountPaperReplayEligibility({
    replayCount: replayIndex.replayCount,
    journalCount: replayIndex.hedgeCycleJournalCount,
    equityCount: replayIndex.equityCurveCount,
    exposureCount: replayIndex.exposureSeriesCount,
    mismatchCount: replayIndex.mismatchEventCount,
    stability,
    regime,
    timeframe
  });
  const decision = evaluateDualAccountPromotionGate({
    dualAccountAccountingPass: replayIndex.replayCount > 0,
    hedgeCyclePnlPass: stability.negativeExpectancyCount <= stability.datasetCount / 2,
    hedgeRatioControlPass: stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    netExposureControlPass: stability.datasets.every((dataset) => dataset.exposureVerdict !== "blocked"),
    legMismatchSimulationPass: stability.highMismatchRiskCount === 0,
    rebateDependencyPass: stability.highRebateDependencyCount === 0,
    dualAccountPaperReplayPass: eligibility.hasDualAccountReplay,
    humanReviewPass: false
  });
  const promotion = reevaluateDualAccountPromotion({ replayEvidencePresent: replayIndex.replayCount > 0, robustnessVerdict: robustness.verdict, eligibilityPass: eligibility.eligibleForExpandedPaperReplay, rankingPrimaryMetric: "hedge_cycle", decision });
  const noTradeAudit = readJson<NoTradeOpportunityAudit>(join(INDEX_DIR, "phase20_no_trade_opportunity_audit.json"));
  const rawChurnRiskAudit = readJson<ChurnRiskReport>(join(INDEX_DIR, "phase20_churn_risk_report.json"));
  const churnRiskAudit = rawChurnRiskAudit && rawChurnRiskAudit.cycleCount === 0
    ? { ...rawChurnRiskAudit, churnRiskLevel: "low" as const, verdict: "pass" as const, reasons: ["no_cycles_no_churn_observed"] }
    : rawChurnRiskAudit;
  const warnings = [
    "phase21_is_offline_paper_replay_only",
    ...(primary.reduce((sum, result) => sum + result.hedgeCycleJournal.length, 0) < 8 ? ["expanded_primary_cycle_count_low"] : []),
    ...(churnRiskAudit?.verdict === "reject" ? ["expanded_churn_risk_reject"] : []),
    ...(robustness.verdict === "research_only" ? ["expanded_robustness_research_only"] : [])
  ];
  const blockingReasons = eligibility.eligibleForExpandedPaperReplay && (stability.verdict === "reject" || regime.verdict === "reject") ? ["eligibility_true_despite_rejected_audit"] : [];
  const verdict: Phase21ExpandedReplayReport["verdict"] = blockingReasons.length > 0 ? "blocked" : stability.verdict === "reject" ? "research_only" : regime.verdict === "observe_only" || stability.verdict === "warning" ? "observe_only" : eligibility.eligibleForExpandedPaperReplay ? "pass" : "warning";
  const report: Phase21ExpandedReplayReport = {
    generatedAt: new Date().toISOString(),
    replayRoot: root,
    replayIndex,
    primaryDatasetCount: primary.length,
    diagnosticDatasetCount: diagnostic.length,
    primaryCycleCount: primary.reduce((sum, result) => sum + result.hedgeCycleJournal.length, 0),
    diagnosticCycleCount: diagnostic.reduce((sum, result) => sum + result.hedgeCycleJournal.length, 0),
    noTradeAudit,
    rebateDependencyAudit: primary.map((result) => ({ symbol: result.symbol, timeframe: result.timeframe, dependencyLevel: result.rebateAudit.dependencyLevel, verdict: result.rebateAudit.verdict })),
    churnRiskAudit,
    stability,
    regime,
    timeframe,
    robustness,
    eligibility,
    promotion,
    verdict,
    warnings,
    blockingReasons
  };
  mkdirSync(INDEX_DIR, { recursive: true });
  writeFileSync(join(INDEX_DIR, "phase21_expanded_paper_replay_report.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_dual_account_replay_index.json"), `${JSON.stringify(replayIndex, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_expanded_stability.json"), `${JSON.stringify(stability, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_expanded_regime.json"), `${JSON.stringify(regime, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_expanded_timeframe.json"), `${JSON.stringify(timeframe, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_expanded_robustness.json"), `${JSON.stringify(robustness, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_expanded_paper_replay_eligibility.json"), `${JSON.stringify(eligibility, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_expanded_promotion.json"), `${JSON.stringify(promotion, null, 2)}\n`);
  if (noTradeAudit) writeFileSync(join(INDEX_DIR, "phase21_no_trade_audit.json"), `${JSON.stringify(noTradeAudit, null, 2)}\n`);
  if (churnRiskAudit) writeFileSync(join(INDEX_DIR, "phase21_churn_risk_audit.json"), `${JSON.stringify(churnRiskAudit, null, 2)}\n`);
  writeFileSync(join(INDEX_DIR, "phase21_rebate_dependency_audit.json"), `${JSON.stringify(report.rebateDependencyAudit, null, 2)}\n`);
  return report;
}
