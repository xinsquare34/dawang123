import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import type { RelativeValueHedgeV42Report } from "./relativeValueHedgeV42.ts";

export interface Phase26DMonthBucket {
  month: string;
  cycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
  noTradeCount: number;
  verdict: "pass" | "warning" | "needs_more_data";
}

export interface Phase26DWalkForwardWindow {
  windowId: string;
  trainMonths: string[];
  testMonth: string;
  trainCycleCount: number;
  testCycleCount: number;
  trainNetWithoutRebate: number;
  testNetWithoutRebate: number;
  testNetPnl: number;
  verdict: "pass" | "warning" | "needs_more_data";
  reasons: string[];
}

export interface Phase26DOosWalkForwardReport {
  generatedAt: string;
  phase: "26-D";
  sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_2";
  trainMonths: string[];
  testMonths: string[];
  monthBuckets: Phase26DMonthBucket[];
  walkForwardWindows: Phase26DWalkForwardWindow[];
  selectionBiasAudit: {
    noTradeRate: number;
    acceptedCycleCount: number;
    rejectedCycleCount: number;
    noTradeVerdict: string;
    warning: string | null;
  };
  oosChecks: {
    hasOosCycles: boolean;
    trainNetWithoutRebatePositive: boolean;
    testNetWithoutRebatePositive: boolean;
    walkForwardHasEnoughWindows: boolean;
    profitFactorLossDenominatorObserved: boolean;
    noTradeNotOverfiltered: boolean;
  };
  verdict: "pass" | "observe_only" | "needs_more_data" | "reject";
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

function monthFromTimestamp(timestamp: number): string {
  const normalized = timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
  return new Date(normalized).toISOString().slice(0, 7);
}

function sum(cycles: HedgeCycle[], field: "hedgeCycleNetPnl" | "hedgeCycleNetWithoutRebate"): number {
  return cycles.reduce((total, cycle) => total + cycle[field], 0);
}

function cyclesForMonths(cycles: HedgeCycle[], months: string[]): HedgeCycle[] {
  const allowed = new Set(months);
  return cycles.filter((cycle) => allowed.has(monthFromTimestamp(cycle.openTime)));
}

export function buildPhase26DOosWalkForwardReport(input: { sourceReport?: RelativeValueHedgeV42Report; sourcePath?: string } = {}): Phase26DOosWalkForwardReport {
  const source = input.sourceReport ?? JSON.parse(readFileSync(input.sourcePath ?? "k线数据分析/indexes/phase26_relative_value_hedge_v4_2_report.json", "utf8")) as RelativeValueHedgeV42Report;
  const acceptedCycles = source.acceptedPrimaryCycles;
  const allMonths = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04"];
  const trainMonths = ["2025-11", "2025-12", "2026-01"];
  const testMonths = ["2026-02", "2026-03", "2026-04"];
  const monthBuckets = allMonths.map((month) => {
    const cycles = cyclesForMonths(acceptedCycles, [month]);
    const noTradeCount = source.noTradeDecisions.filter((decision) => monthFromTimestamp(decision.timestamp) === month).length;
    return {
      month,
      cycleCount: cycles.length,
      netPnl: sum(cycles, "hedgeCycleNetPnl"),
      netWithoutRebate: sum(cycles, "hedgeCycleNetWithoutRebate"),
      noTradeCount,
      verdict: cycles.length === 0 ? "needs_more_data" as const : sum(cycles, "hedgeCycleNetWithoutRebate") > 0 ? "pass" as const : "warning" as const
    };
  });
  const walkForwardWindows: Phase26DWalkForwardWindow[] = [
    { windowId: "wf_2025_11_2025_12_to_2026_01", trainMonths: ["2025-11", "2025-12"], testMonth: "2026-01" },
    { windowId: "wf_2025_12_2026_01_to_2026_02", trainMonths: ["2025-12", "2026-01"], testMonth: "2026-02" },
    { windowId: "wf_2026_01_2026_02_to_2026_03", trainMonths: ["2026-01", "2026-02"], testMonth: "2026-03" },
    { windowId: "wf_2026_02_2026_03_to_2026_04", trainMonths: ["2026-02", "2026-03"], testMonth: "2026-04" }
  ].map((window) => {
    const trainCycles = cyclesForMonths(acceptedCycles, window.trainMonths);
    const testCycles = cyclesForMonths(acceptedCycles, [window.testMonth]);
    const trainNetWithoutRebate = sum(trainCycles, "hedgeCycleNetWithoutRebate");
    const testNetWithoutRebate = sum(testCycles, "hedgeCycleNetWithoutRebate");
    const reasons = [
      ...(trainCycles.length === 0 ? ["train_window_has_no_cycles"] : []),
      ...(testCycles.length === 0 ? ["test_window_has_no_cycles"] : []),
      ...(testCycles.length > 0 && testNetWithoutRebate <= 0 ? ["test_no_rebate_net_not_positive"] : [])
    ];
    return {
      ...window,
      trainCycleCount: trainCycles.length,
      testCycleCount: testCycles.length,
      trainNetWithoutRebate,
      testNetWithoutRebate,
      testNetPnl: sum(testCycles, "hedgeCycleNetPnl"),
      verdict: reasons.length === 0 ? "pass" as const : reasons.includes("test_no_rebate_net_not_positive") ? "warning" as const : "needs_more_data" as const,
      reasons
    };
  });
  const trainCycles = cyclesForMonths(acceptedCycles, trainMonths);
  const testCycles = cyclesForMonths(acceptedCycles, testMonths);
  const noTradeRate = source.noTradeAudit.noTradeRate;
  const selectionBiasWarning = noTradeRate > 0.99 && acceptedCycles.length < 12 ? "very_high_no_trade_rate_with_small_accepted_sample" : null;
  const oosChecks = {
    hasOosCycles: testCycles.length > 0,
    trainNetWithoutRebatePositive: sum(trainCycles, "hedgeCycleNetWithoutRebate") > 0,
    testNetWithoutRebatePositive: sum(testCycles, "hedgeCycleNetWithoutRebate") > 0,
    walkForwardHasEnoughWindows: walkForwardWindows.filter((window) => window.verdict === "pass").length >= 2,
    profitFactorLossDenominatorObserved: source.metrics.losingCycleCount > 0,
    noTradeNotOverfiltered: !selectionBiasWarning
  };
  const warnings = [
    ...(!oosChecks.hasOosCycles ? ["phase26d_no_oos_cycles"] : []),
    ...(!oosChecks.walkForwardHasEnoughWindows ? ["phase26d_walk_forward_windows_insufficient"] : []),
    ...(!oosChecks.profitFactorLossDenominatorObserved ? ["phase26d_profit_factor_loss_denominator_missing"] : []),
    ...(selectionBiasWarning ? [selectionBiasWarning] : []),
    ...(monthBuckets.filter((bucket) => bucket.cycleCount === 0).length > 2 ? ["phase26d_month_bucket_coverage_sparse"] : [])
  ];
  const passable = oosChecks.hasOosCycles && oosChecks.trainNetWithoutRebatePositive && oosChecks.testNetWithoutRebatePositive && oosChecks.walkForwardHasEnoughWindows && oosChecks.noTradeNotOverfiltered;
  const verdict: Phase26DOosWalkForwardReport["verdict"] = passable && oosChecks.profitFactorLossDenominatorObserved ? "pass"
    : passable ? "observe_only"
      : acceptedCycles.length === 0 ? "reject"
        : "needs_more_data";
  return {
    generatedAt: new Date().toISOString(),
    phase: "26-D",
    sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_2",
    trainMonths,
    testMonths,
    monthBuckets,
    walkForwardWindows,
    selectionBiasAudit: {
      noTradeRate,
      acceptedCycleCount: acceptedCycles.length,
      rejectedCycleCount: source.rejectedCycleCount,
      noTradeVerdict: source.noTradeAudit.verdict,
      warning: selectionBiasWarning
    },
    oosChecks,
    verdict,
    warnings,
    nextRequiredActions: [
      ...(verdict === "pass" || verdict === "observe_only" ? ["phase27_can_be_considered_only_as_offline_expanded_paper_replay"] : ["do_not_start_phase27_until_oos_walk_forward_improves"]),
      ...(!oosChecks.profitFactorLossDenominatorObserved ? ["expand_sample_until_loss_denominator_is_observable"] : []),
      ...(selectionBiasWarning ? ["reduce_selection_bias_or_expand_month_coverage_before_promotion"] : []),
      "keep_testnet_and_live_forbidden"
    ],
    noLiveExecution: true
  };
}

export function generatePhase26DOosWalkForwardDossier(report: Phase26DOosWalkForwardReport): string {
  return `# Phase 26-D OOS / Walk-Forward Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This phase validates whether v4.2 is likely sample-specific. It does not change strategy parameters and does not authorize expanded paper replay, testnet, or live execution by itself.

## Train / Test Split
Train months: ${report.trainMonths.join(", ")}.
Test months: ${report.testMonths.join(", ")}.

## Month Buckets
${report.monthBuckets.map((bucket) => `- ${bucket.month}: cycles=${bucket.cycleCount}, netWithoutRebate=${bucket.netWithoutRebate}, verdict=${bucket.verdict}`).join("\n")}

## Walk-Forward Windows
${report.walkForwardWindows.map((window) => `- ${window.windowId}: trainCycles=${window.trainCycleCount}, testCycles=${window.testCycleCount}, testNetWithoutRebate=${window.testNetWithoutRebate}, verdict=${window.verdict}`).join("\n")}

## Selection Bias Audit
No-trade rate: ${report.selectionBiasAudit.noTradeRate}.
Accepted cycles: ${report.selectionBiasAudit.acceptedCycleCount}.
Rejected cycles: ${report.selectionBiasAudit.rejectedCycleCount}.
Warning: ${report.selectionBiasAudit.warning ?? "none"}.

## OOS Checks
Has OOS cycles: ${String(report.oosChecks.hasOosCycles)}.
Train no-rebate positive: ${String(report.oosChecks.trainNetWithoutRebatePositive)}.
Test no-rebate positive: ${String(report.oosChecks.testNetWithoutRebatePositive)}.
Walk-forward enough windows: ${String(report.oosChecks.walkForwardHasEnoughWindows)}.
Profit-factor loss denominator observed: ${String(report.oosChecks.profitFactorLossDenominatorObserved)}.
No-trade not overfiltered: ${String(report.oosChecks.noTradeNotOverfiltered)}.

## Verdict
${report.verdict}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase26DOosWalkForwardArtifacts(report = buildPhase26DOosWalkForwardReport()): Phase26DOosWalkForwardReport {
  mkdirSync("k线数据分析/indexes", { recursive: true });
  mkdirSync("k线数据分析/dossiers", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase26d_oos_walk_forward_validation.json", `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync("k线数据分析/dossiers/phase26d_oos_walk_forward_validation.md", generatePhase26DOosWalkForwardDossier(report));
  return report;
}
