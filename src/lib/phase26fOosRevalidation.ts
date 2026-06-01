import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { HedgeCycle } from "./hedgeCycle.ts";
import type { RelativeValueHedgeV43Report } from "./relativeValueHedgeV43.ts";

export interface Phase26FMonthBucket {
  month: string;
  cycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
  noTradeCount: number;
  verdict: "pass" | "warning" | "needs_more_data";
}

export interface Phase26FWalkForwardWindow {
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

export interface Phase26FOosRevalidationReport {
  generatedAt: string;
  phase: "26-F";
  sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_3";
  trainMonths: string[];
  testMonths: string[];
  monthBuckets: Phase26FMonthBucket[];
  walkForwardWindows: Phase26FWalkForwardWindow[];
  audits: {
    noTradeRate: number;
    noTradeVerdict: string;
    rebateDependency: string;
    churnRisk: string;
    profitFactorLossDenominatorObserved: boolean;
  };
  oosChecks: {
    hasOosCycles: boolean;
    testNetWithoutRebatePositive: boolean;
    walkForwardHasEnoughWindows: boolean;
    noTradeNotOverfiltered: boolean;
    rebateDependencyNotHigh: boolean;
    churnNotHigh: boolean;
  };
  verdict: "pass" | "observe_only" | "needs_more_data" | "reject";
  allowPhase27: boolean;
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

function normalizedMs(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizedMs(timestamp)).toISOString().slice(0, 7);
}

function cyclesForMonths(cycles: HedgeCycle[], months: string[]): HedgeCycle[] {
  const allowed = new Set(months);
  return cycles.filter((cycle) => allowed.has(monthFromTimestamp(cycle.openTime)));
}

function sum(cycles: HedgeCycle[], field: "hedgeCycleNetPnl" | "hedgeCycleNetWithoutRebate"): number {
  return cycles.reduce((total, cycle) => total + cycle[field], 0);
}

export function buildPhase26FOosRevalidationReport(input: { sourceReport?: RelativeValueHedgeV43Report; sourcePath?: string } = {}): Phase26FOosRevalidationReport {
  const source = input.sourceReport ?? JSON.parse(readFileSync(input.sourcePath ?? "k线数据分析/indexes/phase26_relative_value_hedge_v4_3_report.json", "utf8")) as RelativeValueHedgeV43Report;
  const acceptedCycles = source.acceptedPrimaryCycles;
  const allMonths = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04"];
  const trainMonths = ["2025-11", "2025-12", "2026-01"];
  const testMonths = ["2026-02", "2026-03", "2026-04"];
  const monthBuckets = allMonths.map((month) => {
    const cycles = cyclesForMonths(acceptedCycles, [month]);
    const noTradeCount = source.noTradeDecisions.filter((decision) => monthFromTimestamp(decision.timestamp) === month).length;
    const netWithoutRebate = sum(cycles, "hedgeCycleNetWithoutRebate");
    return {
      month,
      cycleCount: cycles.length,
      netPnl: sum(cycles, "hedgeCycleNetPnl"),
      netWithoutRebate,
      noTradeCount,
      verdict: cycles.length === 0 ? "needs_more_data" as const : netWithoutRebate > 0 ? "pass" as const : "warning" as const
    };
  });
  const walkForwardWindows: Phase26FWalkForwardWindow[] = [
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
  const testCycles = cyclesForMonths(acceptedCycles, testMonths);
  const oosChecks = {
    hasOosCycles: testCycles.length > 0,
    testNetWithoutRebatePositive: sum(testCycles, "hedgeCycleNetWithoutRebate") > 0,
    walkForwardHasEnoughWindows: walkForwardWindows.filter((window) => window.verdict === "pass").length >= 2,
    noTradeNotOverfiltered: source.noTradeAudit.verdict !== "overfiltered",
    rebateDependencyNotHigh: !["high", "extreme"].includes(source.primarySummary.rebateDependency),
    churnNotHigh: !["high", "extreme"].includes(source.primarySummary.churnRisk)
  };
  const profitFactorLossDenominatorObserved = source.metrics.losingCycleCount > 0;
  const warnings = [
    ...(!profitFactorLossDenominatorObserved ? ["phase26f_profit_factor_loss_denominator_missing"] : []),
    ...(source.noTradeAudit.warnings ?? []).map((warning) => `phase26f_${warning}`),
    ...(monthBuckets.filter((bucket) => bucket.cycleCount === 0).length > 2 ? ["phase26f_month_bucket_coverage_sparse"] : [])
  ];
  const hardPass = Object.values(oosChecks).every(Boolean);
  const verdict: Phase26FOosRevalidationReport["verdict"] = hardPass && profitFactorLossDenominatorObserved ? "pass"
    : hardPass ? "observe_only"
      : acceptedCycles.length === 0 ? "reject"
        : "needs_more_data";
  return {
    generatedAt: new Date().toISOString(),
    phase: "26-F",
    sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_3",
    trainMonths,
    testMonths,
    monthBuckets,
    walkForwardWindows,
    audits: {
      noTradeRate: source.noTradeAudit.noTradeRate,
      noTradeVerdict: source.noTradeAudit.verdict,
      rebateDependency: source.primarySummary.rebateDependency,
      churnRisk: source.primarySummary.churnRisk,
      profitFactorLossDenominatorObserved
    },
    oosChecks,
    verdict,
    allowPhase27: verdict === "pass" || verdict === "observe_only",
    warnings,
    nextRequiredActions: [
      ...(verdict === "pass" || verdict === "observe_only" ? ["phase27_expanded_offline_paper_replay_allowed"] : ["do_not_start_phase27"]),
      ...(!profitFactorLossDenominatorObserved ? ["expanded_replay_must_observe_loss_denominator_before_any_higher_promotion"] : []),
      "keep_testnet_and_live_forbidden"
    ],
    noLiveExecution: true
  };
}

export function generatePhase26FOosRevalidationDossier(report: Phase26FOosRevalidationReport): string {
  return `# Phase 26-F OOS / Walk-Forward Revalidation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This phase revalidates v4.3 after the OOS opportunity repair. It can allow only the next offline expanded paper replay phase. It does not authorize testnet or live execution.

## Month Buckets
${report.monthBuckets.map((bucket) => `- ${bucket.month}: cycles=${bucket.cycleCount}, netWithoutRebate=${bucket.netWithoutRebate}, verdict=${bucket.verdict}`).join("\n")}

## Walk-Forward Windows
${report.walkForwardWindows.map((window) => `- ${window.windowId}: trainCycles=${window.trainCycleCount}, testCycles=${window.testCycleCount}, testNetWithoutRebate=${window.testNetWithoutRebate}, verdict=${window.verdict}, reasons=${window.reasons.join(", ") || "none"}`).join("\n")}

## Audits
No-trade rate: ${report.audits.noTradeRate}.
No-trade verdict: ${report.audits.noTradeVerdict}.
Rebate dependency: ${report.audits.rebateDependency}.
Churn risk: ${report.audits.churnRisk}.
Profit-factor loss denominator observed: ${String(report.audits.profitFactorLossDenominatorObserved)}.

## OOS Checks
Has OOS cycles: ${String(report.oosChecks.hasOosCycles)}.
Test no-rebate positive: ${String(report.oosChecks.testNetWithoutRebatePositive)}.
Walk-forward enough windows: ${String(report.oosChecks.walkForwardHasEnoughWindows)}.
No-trade not overfiltered: ${String(report.oosChecks.noTradeNotOverfiltered)}.
Rebate dependency not high: ${String(report.oosChecks.rebateDependencyNotHigh)}.
Churn not high: ${String(report.oosChecks.churnNotHigh)}.

## Verdict
${report.verdict}.
Allow Phase 27: ${String(report.allowPhase27)}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase26FOosRevalidationArtifacts(report = buildPhase26FOosRevalidationReport()): Phase26FOosRevalidationReport {
  mkdirSync("k线数据分析/indexes", { recursive: true });
  mkdirSync("k线数据分析/dossiers", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase26f_oos_revalidation.json", `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync("k线数据分析/dossiers/phase26f_oos_revalidation.md", generatePhase26FOosRevalidationDossier(report));
  return report;
}
