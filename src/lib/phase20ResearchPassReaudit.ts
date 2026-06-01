import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Phase20DatasetReplayResult } from "./phase20ResearchPassReplay.ts";
import { calculateDualAccountRobustness, type DualAccountRobustnessScore } from "./dualAccountRobustnessScore.ts";
import { evaluateDualAccountPaperReplayEligibility, type DualAccountPaperReplayEligibility } from "./dualAccountPaperReplayEligibilityGate.ts";
import { evaluateDualAccountPromotionGate, reevaluateDualAccountPromotion, type DualAccountPromotionReevaluation } from "./dualAccountPromotionGate.ts";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";
import type { HedgeCycleRegimeAuditReport } from "./hedgeCycleRegimeAudit.ts";
import type { HedgeCycleTimeframeConsistencyReport } from "./hedgeCycleTimeframeConsistency.ts";
import { buildDualAccountReplayIndex } from "./dualAccountReplayIndex.ts";

export interface Phase20ResearchPassReaudit {
  generatedAt: string;
  primaryDatasetCount: number;
  diagnosticDatasetCount: number;
  primaryCycleCount: number;
  diagnosticCycleCount: number;
  stability: HedgeCycleStabilityAuditReport;
  regime: HedgeCycleRegimeAuditReport;
  timeframe: HedgeCycleTimeframeConsistencyReport;
  robustness: DualAccountRobustnessScore;
  eligibility: DualAccountPaperReplayEligibility;
  promotion: DualAccountPromotionReevaluation;
  verdict: "pass" | "warning" | "observe_only" | "research_only" | "blocked";
  reasons: string[];
}

function summaryFiles(root: string): string[] {
  const dir = join(root, "replay_summaries");
  return existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => join(dir, file)) : [];
}

function loadResults(root: string): Phase20DatasetReplayResult[] {
  return summaryFiles(root).map((path) => {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as { replayResult: Phase20DatasetReplayResult };
    return parsed.replayResult;
  });
}

function buildStability(results: Phase20DatasetReplayResult[]): HedgeCycleStabilityAuditReport {
  const primary = results.filter((result) => result.role === "primary_15m");
  const datasets = primary.map((result) => ({
    replayId: result.replayId,
    symbol: result.symbol,
    timeframe: result.timeframe,
    hedgeCycleNetExpectancy: result.hedgeCycleMetrics.hedgeCycleExpectancyNet,
    hedgeCycleProfitFactorNet: result.hedgeCycleMetrics.hedgeCycleProfitFactorNet,
    combinedDrawdown: result.combinedEquityCurve.length > 1 ? Math.max(0, ...result.combinedEquityCurve.map((value, index) => Math.max(...result.combinedEquityCurve.slice(0, index + 1)) - value)) : 0,
    rebateDependency: result.rebateAudit.dependencyLevel,
    legMismatchRisk: result.mismatchEvents.some((event) => event.severity === "high" || event.severity === "critical") ? "high" as const : "low" as const,
    exposureVerdict: result.hedgeRatioSeries.some((ratio) => ratio < 0.8 || ratio > 1.2) ? "warning" : "pass"
  }));
  const negativeExpectancyCount = datasets.filter((dataset) => dataset.hedgeCycleNetExpectancy < 0).length;
  const lowProfitFactorCount = datasets.filter((dataset) => dataset.hedgeCycleProfitFactorNet !== null && dataset.hedgeCycleProfitFactorNet < 1.2).length;
  const insufficientOpportunityCount = primary.filter((result) => result.hedgeCycleJournal.length === 0).length;
  const highRebateDependencyCount = datasets.filter((dataset) => ["high", "extreme"].includes(dataset.rebateDependency)).length;
  const highMismatchRiskCount = datasets.filter((dataset) => dataset.legMismatchRisk === "high").length;
  const stabilityScore = Math.max(0, 100 - negativeExpectancyCount * 25 - lowProfitFactorCount * 20 - highRebateDependencyCount * 30 - highMismatchRiskCount * 30 - (datasets.length < 2 ? 25 : 0));
  const reasons = [
    ...(datasets.length < 2 ? ["primary_15m_dataset_count_low"] : []),
    ...(negativeExpectancyCount > datasets.length / 2 ? ["primary_negative_expectancy_majority"] : []),
    ...(lowProfitFactorCount > datasets.length / 2 ? ["primary_profit_factor_below_target_majority"] : []),
    ...(insufficientOpportunityCount > 0 ? ["primary_15m_insufficient_opportunities"] : []),
    ...(highRebateDependencyCount > 0 ? ["primary_rebate_dependency_high"] : []),
    ...(highMismatchRiskCount > 0 ? ["primary_mismatch_risk_high"] : [])
  ];
  const verdict: HedgeCycleStabilityAuditReport["verdict"] = datasets.length < 2 ? "needs_more_data" : reasons.some((reason) => reason.includes("majority") || reason.includes("high")) ? "reject" : lowProfitFactorCount > 0 || negativeExpectancyCount > 0 || insufficientOpportunityCount > 0 ? "warning" : "pass";
  return { generatedAt: new Date().toISOString(), datasetCount: datasets.length, negativeExpectancyCount, lowProfitFactorCount, highRebateDependencyCount, highMismatchRiskCount, stabilityScore, verdict, reasons, datasets };
}

function buildRegime(stability: HedgeCycleStabilityAuditReport, results: Phase20DatasetReplayResult[]): HedgeCycleRegimeAuditReport {
  const primary = results.filter((result) => result.role === "primary_15m");
  const failedBreakoutNoTradeCount = primary.flatMap((result) => result.failedBreakoutDecisions).filter((decision) => decision.verdict === "no_trade" || decision.verdict === "blocked").length;
  const failedBreakoutLossCount = primary.flatMap((result) => result.hedgeCycleJournal).filter((cycle) => cycle.longLeg?.exitReason.includes("failed_breakout") || cycle.shortLeg?.exitReason.includes("failed_breakout")).length;
  const failedBreakoutStatus: HedgeCycleRegimeAuditReport["failedBreakoutStatus"] = failedBreakoutLossCount > 0 ? "blocked" : failedBreakoutNoTradeCount > 0 ? "improved" : "needs_more_data";
  const blockedRegimes = failedBreakoutLossCount > 0 ? ["failed_breakout"] : [];
  const reasons = [
    ...(stability.datasetCount === 0 ? ["no_primary_15m_data"] : []),
    ...(failedBreakoutLossCount > 0 ? ["failed_breakout_loss_remaining"] : []),
    ...(failedBreakoutNoTradeCount > 0 && failedBreakoutLossCount === 0 ? ["failed_breakout_routed_to_no_trade"] : [])
  ];
  const verdict: HedgeCycleRegimeAuditReport["verdict"] = stability.datasetCount === 0 ? "needs_more_data" : failedBreakoutLossCount > 0 ? "reject" : stability.verdict === "pass" ? "pass" : "observe_only";
  return { generatedAt: new Date().toISOString(), regimes: ["trend_up", "trend_down", "range", "high_volatility", "failed_breakout", "low_liquidity_proxy"], failedBreakoutStatus, blockedRegimes, verdict, reasons };
}

function buildTimeframe(results: Phase20DatasetReplayResult[]): HedgeCycleTimeframeConsistencyReport {
  const primary = results.filter((result) => result.role === "primary_15m");
  const diagnostic = results.filter((result) => result.role === "diagnostic_5m");
  return {
    generatedAt: new Date().toISOString(),
    symbols: [...new Set(results.map((result) => result.symbol))],
    timeframes: [...new Set(results.map((result) => result.timeframe))],
    consistencyScore: primary.length >= 2 && diagnostic.length >= 2 ? 80 : 65,
    conflictWarnings: diagnostic.length > 0 ? ["5m_diagnostic_only_not_primary_ranking"] : [],
    preferredResearchTimeframe: "15m",
    verdict: primary.length >= 2 ? "pass" : "needs_more_data"
  };
}

export function runPhase20ResearchPassReaudit(root = "k线数据分析/dual_account_replays_phase20"): Phase20ResearchPassReaudit {
  const results = loadResults(root);
  const stability = buildStability(results);
  const regime = buildRegime(stability, results);
  const timeframe = buildTimeframe(results);
  const replayIndex = buildDualAccountReplayIndex(root);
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
  const primary = results.filter((result) => result.role === "primary_15m");
  const diagnostic = results.filter((result) => result.role === "diagnostic_5m");
  const reasons = [...new Set([...stability.reasons, ...regime.reasons, ...robustness.reasons, ...eligibility.blockingReasons])];
  const verdict: Phase20ResearchPassReaudit["verdict"] = stability.verdict === "reject" ? "research_only" : regime.verdict === "observe_only" || stability.verdict === "warning" ? "observe_only" : eligibility.eligibleForExpandedPaperReplay ? "pass" : "warning";
  const report = { generatedAt: new Date().toISOString(), primaryDatasetCount: primary.length, diagnosticDatasetCount: diagnostic.length, primaryCycleCount: primary.reduce((sum, result) => sum + result.hedgeCycleJournal.length, 0), diagnosticCycleCount: diagnostic.reduce((sum, result) => sum + result.hedgeCycleJournal.length, 0), stability, regime, timeframe, robustness, eligibility, promotion, verdict, reasons };
  mkdirSync(dirname("k线数据分析/indexes/phase20_research_pass_reaudit.json"), { recursive: true });
  writeFileSync("k线数据分析/indexes/phase20_research_pass_reaudit.json", `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase20_hedge_cycle_stability_audit.json", `${JSON.stringify(stability, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase20_hedge_cycle_regime_audit.json", `${JSON.stringify(regime, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase20_hedge_cycle_timeframe_consistency.json", `${JSON.stringify(timeframe, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase20_dual_account_robustness_score.json", `${JSON.stringify(robustness, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase20_dual_account_paper_replay_eligibility.json", `${JSON.stringify(eligibility, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase20_dual_account_promotion.json", `${JSON.stringify(promotion, null, 2)}\n`);
  return report;
}
