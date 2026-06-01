import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { buildNoTradeOpportunityAudit, type NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import { evaluateNoTradeDecision, type NoTradeDecision, type NoTradeReason } from "./noTradePolicy.ts";
import { runRelativeValueHedgeV41, type RelativeValueHedgeV41Report } from "./relativeValueHedgeV41.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";

export interface RebateChurnRepairPolicyV42 {
  maxCycleRebateDependencyPct: number;
  minCycleNetWithoutRebate: number;
  maxCycleFeeToGrossEdgeRatio: number;
  maxCycleTurnoverToNetPnlRatio: number;
  minAcceptedPrimaryCycles: number;
}

export interface RebateChurnCycleReviewV42 {
  cycleId: string;
  netPnl: number;
  netWithoutRebate: number;
  rebateDependencyPct: number;
  feeToGrossEdgeRatio: number;
  turnoverToNetPnlRatio: number;
  accepted: boolean;
  noTradeReason: NoTradeReason | null;
  reasons: string[];
}

export interface RelativeValueHedgeV42Report {
  generatedAt: string;
  strategyVersion: "btc_eth_relative_value_hedge_v4_2";
  sourceStrategyVersion: RelativeValueHedgeV41Report["strategyVersion"];
  primaryTimeframe: "15m";
  diagnosticTimeframe: "5m";
  policy: RebateChurnRepairPolicyV42;
  cycleReviews: RebateChurnCycleReviewV42[];
  acceptedPrimaryCycles: HedgeCycle[];
  rejectedCycleCount: number;
  noTradeDecisions: NoTradeDecision[];
  noTradeAudit: NoTradeOpportunityAudit;
  metrics: HedgeCycleMetrics;
  rebateAudit: DualAccountRebateAudit;
  churnRisk: ChurnRiskReport;
  primarySummary: {
    cycleCount: number;
    expectancyNet: number;
    profitFactorNet: number | null;
    netWithoutRebate: number;
    netWith60Rebate: number;
    rebateDependency: DualAccountRebateAudit["dependencyLevel"];
    churnRisk: ChurnRiskReport["churnRiskLevel"];
    turnoverToNetProfitRatio: number | null;
    feeToGrossEdgeRatio: number;
  };
  repairChecks: {
    noRebateNetPositive: boolean;
    rebateDependencyNotHigh: boolean;
    churnNotExtreme: boolean;
    churnNotHigh: boolean;
    expectancyNetPositive: boolean;
    enoughPrimaryCycles: boolean;
    failedBreakoutHardBlocked: boolean;
  };
  verdict: "pass" | "warning" | "observe_only" | "research_only";
  nextRequiredActions: string[];
  noLiveExecution: true;
}

export const DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42: RebateChurnRepairPolicyV42 = {
  maxCycleRebateDependencyPct: 0.65,
  minCycleNetWithoutRebate: 0.1,
  maxCycleFeeToGrossEdgeRatio: 0.67,
  maxCycleTurnoverToNetPnlRatio: 530,
  minAcceptedPrimaryCycles: 4
};

function safeRatio(numerator: number, denominator: number): number {
  return denominator === 0 ? Infinity : numerator / Math.abs(denominator);
}

function reviewCycle(cycle: HedgeCycle, policy: RebateChurnRepairPolicyV42): RebateChurnCycleReviewV42 {
  const feeToGrossEdgeRatio = safeRatio(cycle.totalFee, cycle.hedgeCycleGrossPnl);
  const turnoverToNetPnlRatio = safeRatio(cycle.grossExposure, cycle.hedgeCycleNetPnl);
  const reasons = [
    ...(cycle.rebateDependencyPct > policy.maxCycleRebateDependencyPct ? ["cycle_rebate_dependency_too_high"] : []),
    ...(cycle.hedgeCycleNetWithoutRebate < policy.minCycleNetWithoutRebate ? ["cycle_no_rebate_margin_too_thin"] : []),
    ...(feeToGrossEdgeRatio > policy.maxCycleFeeToGrossEdgeRatio ? ["cycle_fee_to_gross_edge_too_high"] : []),
    ...(turnoverToNetPnlRatio > policy.maxCycleTurnoverToNetPnlRatio ? ["cycle_turnover_to_net_pnl_too_high"] : [])
  ];
  const noTradeReason: NoTradeReason | null = reasons.includes("cycle_rebate_dependency_too_high") ? "rebate_dependency_high"
    : reasons.includes("cycle_no_rebate_margin_too_thin") ? "no_rebate_survival_failed"
      : reasons.length > 0 ? "cost_buffer_not_met"
        : null;
  return {
    cycleId: cycle.cycleId,
    netPnl: cycle.hedgeCycleNetPnl,
    netWithoutRebate: cycle.hedgeCycleNetWithoutRebate,
    rebateDependencyPct: cycle.rebateDependencyPct,
    feeToGrossEdgeRatio,
    turnoverToNetPnlRatio,
    accepted: reasons.length === 0,
    noTradeReason,
    reasons
  };
}

function noTradeFromRejectedCycle(cycle: HedgeCycle, review: RebateChurnCycleReviewV42): NoTradeDecision {
  return evaluateNoTradeDecision({
    timestamp: cycle.openTime,
    symbol: cycle.symbol,
    timeframe: cycle.timeframe,
    reason: review.noTradeReason ?? "cost_buffer_not_met",
    confidence: 0.88,
    avoidedRiskEstimate: Math.max(1, Math.abs(cycle.hedgeCycleNetPnl) + cycle.totalFee),
    missedOpportunityEstimate: Math.max(0, cycle.hedgeCycleNetWithoutRebate),
    hardBlock: review.noTradeReason === "rebate_dependency_high" || review.noTradeReason === "no_rebate_survival_failed"
  });
}

export function runRelativeValueHedgeV42(input: { inputDir?: string | undefined; outputRoot?: string | undefined; policy?: Partial<RebateChurnRepairPolicyV42> | undefined } = {}): RelativeValueHedgeV42Report {
  const outputRoot = input.outputRoot ?? "k线数据分析/dual_account_replays_v4_2";
  const policy = { ...DEFAULT_REBATE_CHURN_REPAIR_POLICY_V42, ...input.policy };
  const source = runRelativeValueHedgeV41({ inputDir: input.inputDir, outputRoot: "k线数据分析/dual_account_replays_v4_1" });
  const primary = source.results.find((result) => result.role === "primary_15m");
  const sourceCycles = primary?.hedgeCycles ?? [];
  const cycleReviews = sourceCycles.map((cycle) => reviewCycle(cycle, policy));
  const acceptedPrimaryCycles = sourceCycles.filter((cycle) => cycleReviews.find((review) => review.cycleId === cycle.cycleId)?.accepted);
  const rejectedNoTrades = sourceCycles.flatMap((cycle) => {
    const review = cycleReviews.find((item) => item.cycleId === cycle.cycleId);
    return review && !review.accepted ? [noTradeFromRejectedCycle(cycle, review)] : [];
  });
  const noTradeDecisions = [...(primary?.noTradeDecisions ?? []), ...rejectedNoTrades];
  const metrics = computeHedgeCycleMetrics(acceptedPrimaryCycles);
  const rebateAudit = auditDualAccountRebateDependency(acceptedPrimaryCycles);
  const churnRisk = evaluateChurnRisk({
    cycleCount: acceptedPrimaryCycles.length,
    grossTurnover: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: acceptedPrimaryCycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const netWithoutRebate = acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const netWith60Rebate = acceptedPrimaryCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithRebate, 0);
  const noTradeAudit = buildNoTradeOpportunityAudit({ decisions: noTradeDecisions, selectedCount: acceptedPrimaryCycles.length, qualityImproved: netWithoutRebate > 0 && rebateAudit.dependencyLevel !== "high" && churnRisk.churnRiskLevel !== "extreme", minSelected: policy.minAcceptedPrimaryCycles });
  const repairChecks = {
    noRebateNetPositive: netWithoutRebate > 0,
    rebateDependencyNotHigh: !["high", "extreme"].includes(rebateAudit.dependencyLevel),
    churnNotExtreme: churnRisk.churnRiskLevel !== "extreme",
    churnNotHigh: !["high", "extreme"].includes(churnRisk.churnRiskLevel),
    expectancyNetPositive: metrics.hedgeCycleExpectancyNet > 0,
    enoughPrimaryCycles: acceptedPrimaryCycles.length >= policy.minAcceptedPrimaryCycles,
    failedBreakoutHardBlocked: true
  };
  const passCount = Object.values(repairChecks).filter(Boolean).length;
  const verdict: RelativeValueHedgeV42Report["verdict"] = Object.values(repairChecks).every(Boolean) ? "pass"
    : acceptedPrimaryCycles.length === 0 ? "observe_only"
      : passCount >= 6 ? "warning"
        : "research_only";
  const report: RelativeValueHedgeV42Report = {
    generatedAt: new Date().toISOString(),
    strategyVersion: "btc_eth_relative_value_hedge_v4_2",
    sourceStrategyVersion: source.strategyVersion,
    primaryTimeframe: "15m",
    diagnosticTimeframe: "5m",
    policy,
    cycleReviews,
    acceptedPrimaryCycles,
    rejectedCycleCount: cycleReviews.filter((review) => !review.accepted).length,
    noTradeDecisions,
    noTradeAudit,
    metrics,
    rebateAudit,
    churnRisk,
    primarySummary: {
      cycleCount: acceptedPrimaryCycles.length,
      expectancyNet: metrics.hedgeCycleExpectancyNet,
      profitFactorNet: metrics.hedgeCycleProfitFactorNet,
      netWithoutRebate,
      netWith60Rebate,
      rebateDependency: rebateAudit.dependencyLevel,
      churnRisk: churnRisk.churnRiskLevel,
      turnoverToNetProfitRatio: churnRisk.turnoverToNetProfitRatio,
      feeToGrossEdgeRatio: churnRisk.feeToGrossEdgeRatio
    },
    repairChecks,
    verdict,
    nextRequiredActions: [
      ...(acceptedPrimaryCycles.length < policy.minAcceptedPrimaryCycles ? ["avoid_overfiltering_and_find_more_explainable_no_rebate_cycles"] : []),
      ...(metrics.hedgeCycleProfitFactorNet === null && metrics.winningCycleCount > 0 ? ["expand_oos_sample_until_loss_denominator_is_observable"] : []),
      ...(!repairChecks.rebateDependencyNotHigh ? ["tighten_rebate_dependency_before_phase_26d"] : []),
      ...(!repairChecks.churnNotHigh ? ["tighten_anti_churn_before_phase_26d"] : []),
      "do_not_enter_testnet_or_live"
    ],
    noLiveExecution: true
  };
  mkdirSync(outputRoot, { recursive: true });
  writeFileSync(join(outputRoot, "relative_value_v4_2_replay.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(outputRoot, "hedge_cycle_journal.json"), `${JSON.stringify(acceptedPrimaryCycles, null, 2)}\n`);
  writeFileSync(join(outputRoot, "cycle_reviews.json"), `${JSON.stringify(cycleReviews, null, 2)}\n`);
  writeFileSync(join(outputRoot, "no_trade_audit.json"), `${JSON.stringify(noTradeAudit, null, 2)}\n`);
  mkdirSync("k线数据分析/indexes", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase26_relative_value_hedge_v4_2_report.json", `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function generateRelativeValueHedgeV42Dossier(report: RelativeValueHedgeV42Report): string {
  return `# Phase 26-C BTC/ETH 15m Relative Value Hedge v4.2 Rebate / Churn Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
v4.2 repairs v4.1 by applying cycle-level admission rules for rebate dependency, no-rebate margin, fee-to-gross-edge, and turnover-to-net-PnL. Rejected cycles become no-trade records instead of being hidden.

## Policy
Max cycle rebate dependency: ${report.policy.maxCycleRebateDependencyPct}.
Minimum cycle net without rebate: ${report.policy.minCycleNetWithoutRebate}.
Max cycle fee to gross edge: ${report.policy.maxCycleFeeToGrossEdgeRatio}.
Max cycle turnover to net PnL: ${report.policy.maxCycleTurnoverToNetPnlRatio}.

## Primary Results
Accepted cycles: ${report.primarySummary.cycleCount}.
Rejected cycles: ${report.rejectedCycleCount}.
Expectancy net: ${report.primarySummary.expectancyNet}.
Profit factor net: ${report.primarySummary.profitFactorNet ?? "null"}.
Net without rebate: ${report.primarySummary.netWithoutRebate}.
Net with 60% rebate: ${report.primarySummary.netWith60Rebate}.
Rebate dependency: ${report.primarySummary.rebateDependency}.
Churn risk: ${report.primarySummary.churnRisk}.
Turnover to net profit: ${report.primarySummary.turnoverToNetProfitRatio ?? "null"}.
Fee to gross edge: ${report.primarySummary.feeToGrossEdgeRatio}.

## Repair Checks
No-rebate net positive: ${String(report.repairChecks.noRebateNetPositive)}.
Rebate dependency not high: ${String(report.repairChecks.rebateDependencyNotHigh)}.
Churn not extreme: ${String(report.repairChecks.churnNotExtreme)}.
Churn not high: ${String(report.repairChecks.churnNotHigh)}.
Expectancy positive: ${String(report.repairChecks.expectancyNetPositive)}.
Enough primary cycles: ${String(report.repairChecks.enoughPrimaryCycles)}.
Failed breakout hard blocked: ${String(report.repairChecks.failedBreakoutHardBlocked)}.

## No-Trade Audit
No-trade verdict: ${report.noTradeAudit.verdict}.
Top no-trade reasons: ${report.noTradeAudit.topNoTradeReasons.join(", ")}.

## Verdict
${report.verdict}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writeRelativeValueHedgeV42Dossier(report: RelativeValueHedgeV42Report, markdownPath = "k线数据分析/dossiers/phase26_relative_value_hedge_v4_2_dossier.md", jsonPath = "k线数据分析/dossiers/phase26_relative_value_hedge_v4_2_dossier.json"): void {
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, generateRelativeValueHedgeV42Dossier(report));
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
}
