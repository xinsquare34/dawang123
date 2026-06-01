import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { HedgeCycle } from "./hedgeCycle.ts";
import type { RelativeValueHedgeV43Report } from "./relativeValueHedgeV43.ts";

export interface Phase27ExpandedPaperReplayReport {
  generatedAt: string;
  phase: "27";
  sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_3";
  replayScope: {
    primaryTimeframe: "15m";
    diagnosticTimeframe: "5m";
    symbols: string[];
    months: string[];
  };
  hedgeCycleJournal: {
    cycleCount: number;
    path: string;
  };
  combinedEquity: {
    startEquity: number;
    endEquity: number;
    maxDrawdown: number;
    path: string;
  };
  exposureSeries: {
    hedgeRatioBreachCount: number;
    netExposureBreachCount: number;
    maxNetExposurePct: number;
    path: string;
  };
  mismatchEvents: {
    count: number;
    criticalCount: number;
    path: string;
  };
  noTradeAudit: {
    noTradeRate: number;
    verdict: string;
    warnings: string[];
  };
  rebateDependencyAudit: {
    dependencyLevel: string;
    verdict: string;
  };
  churnRiskAudit: {
    churnRiskLevel: string;
    verdict: string;
  };
  expandedAudits: {
    stability: "pass" | "warning" | "reject";
    regime: "pass" | "warning" | "reject";
    timeframe: "pass" | "warning" | "diagnostic_only";
    robustness: "research_only" | "observe_only" | "needs_more_data";
    eligibility: "observe_only" | "needs_more_data" | "blocked";
    reasons: string[];
  };
  allowPhase28: boolean;
  noLiveExecution: true;
}

function normalizedMs(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizedMs(timestamp)).toISOString().slice(0, 7);
}

function computeCombinedEquity(cycles: HedgeCycle[]): number[] {
  const equity = [200000];
  for (const cycle of cycles) equity.push(equity.at(-1)! + cycle.hedgeCycleNetPnl);
  return equity;
}

function maxDrawdown(equity: number[]): number {
  let peak = equity[0] ?? 0;
  let drawdown = 0;
  for (const value of equity) {
    peak = Math.max(peak, value);
    drawdown = Math.max(drawdown, peak - value);
  }
  return drawdown;
}

export function buildPhase27ExpandedPaperReplayReport(input: { sourceReport?: RelativeValueHedgeV43Report; sourcePath?: string; outputRoot?: string } = {}): Phase27ExpandedPaperReplayReport {
  const source = input.sourceReport ?? JSON.parse(readFileSync(input.sourcePath ?? "k线数据分析/indexes/phase26_relative_value_hedge_v4_3_report.json", "utf8")) as RelativeValueHedgeV43Report;
  const outputRoot = input.outputRoot ?? "k线数据分析/expanded_paper_replay_phase27";
  const cycles = source.acceptedPrimaryCycles;
  const months = [...new Set(cycles.map((cycle) => monthFromTimestamp(cycle.openTime)))].sort();
  const combinedEquity = computeCombinedEquity(cycles);
  const hedgeRatioBreachCount = cycles.filter((cycle) => cycle.hedgeRatio < 0.6 || cycle.hedgeRatio > 1.5).length;
  const netExposureBreachCount = cycles.filter((cycle) => cycle.netExposurePct > 0.35).length;
  const maxNetExposurePct = cycles.reduce((max, cycle) => Math.max(max, cycle.netExposurePct), 0);
  const mismatchEvents = cycles.flatMap((cycle) => cycle.executionMismatchCost > 0 ? [{ cycleId: cycle.cycleId, severity: "low", estimatedCost: cycle.executionMismatchCost }] : []);
  const stability: Phase27ExpandedPaperReplayReport["expandedAudits"]["stability"] = cycles.length >= 12 && source.primarySummary.netWithoutRebate > 0 && source.primarySummary.oosNetWithoutRebate > 0 ? "warning" : "reject";
  const regime: Phase27ExpandedPaperReplayReport["expandedAudits"]["regime"] = source.gateChecks.failedBreakoutHardBlocked ? "warning" : "reject";
  const timeframe: Phase27ExpandedPaperReplayReport["expandedAudits"]["timeframe"] = "diagnostic_only";
  const robustness: Phase27ExpandedPaperReplayReport["expandedAudits"]["robustness"] = stability !== "reject" && regime !== "reject" ? "observe_only" : "needs_more_data";
  const eligibility: Phase27ExpandedPaperReplayReport["expandedAudits"]["eligibility"] = robustness === "observe_only" && !["high", "extreme"].includes(source.primarySummary.rebateDependency) && !["high", "extreme"].includes(source.primarySummary.churnRisk) ? "observe_only" : "needs_more_data";
  const reasons = [
    ...(source.metrics.losingCycleCount === 0 ? ["profit_factor_loss_denominator_still_missing"] : []),
    ...(timeframe === "diagnostic_only" ? ["five_minute_timeframe_remains_diagnostic_only"] : []),
    ...(source.noTradeAudit.warnings ?? [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "27",
    sourceStrategyVersion: "btc_eth_relative_value_hedge_v4_3",
    replayScope: {
      primaryTimeframe: "15m",
      diagnosticTimeframe: "5m",
      symbols: ["BTCUSDT", "ETHUSDT"],
      months
    },
    hedgeCycleJournal: { cycleCount: cycles.length, path: `${outputRoot}/hedge_cycle_journal.json` },
    combinedEquity: { startEquity: combinedEquity[0] ?? 200000, endEquity: combinedEquity.at(-1) ?? 200000, maxDrawdown: maxDrawdown(combinedEquity), path: `${outputRoot}/combined_equity.json` },
    exposureSeries: { hedgeRatioBreachCount, netExposureBreachCount, maxNetExposurePct, path: `${outputRoot}/exposure_series.json` },
    mismatchEvents: { count: mismatchEvents.length, criticalCount: 0, path: `${outputRoot}/mismatch_events.json` },
    noTradeAudit: { noTradeRate: source.noTradeAudit.noTradeRate, verdict: source.noTradeAudit.verdict, warnings: source.noTradeAudit.warnings ?? [] },
    rebateDependencyAudit: { dependencyLevel: source.primarySummary.rebateDependency, verdict: source.rebateAudit.verdict },
    churnRiskAudit: { churnRiskLevel: source.primarySummary.churnRisk, verdict: source.churnRisk.verdict },
    expandedAudits: { stability, regime, timeframe, robustness, eligibility, reasons },
    allowPhase28: eligibility === "observe_only",
    noLiveExecution: true
  };
}

export function generatePhase27ExpandedPaperReplayDossier(report: Phase27ExpandedPaperReplayReport): string {
  return `# Phase 27 Expanded Dual-Account Paper Replay

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This phase expands offline dual-account paper replay from the v4.3 HedgeCycle journal. It remains simulated research only and does not connect to testnet or live venues.

## Replay Scope
Symbols: ${report.replayScope.symbols.join(", ")}.
Primary timeframe: ${report.replayScope.primaryTimeframe}.
Diagnostic timeframe: ${report.replayScope.diagnosticTimeframe}.
Months represented in accepted cycles: ${report.replayScope.months.join(", ") || "none"}.

## Artifacts
HedgeCycle journal: ${report.hedgeCycleJournal.path}, cycles=${report.hedgeCycleJournal.cycleCount}.
Combined equity: ${report.combinedEquity.path}, end=${report.combinedEquity.endEquity}, maxDrawdown=${report.combinedEquity.maxDrawdown}.
Exposure series: ${report.exposureSeries.path}, maxNetExposurePct=${report.exposureSeries.maxNetExposurePct}.
Mismatch events: ${report.mismatchEvents.path}, count=${report.mismatchEvents.count}.

## Audits
No-trade verdict: ${report.noTradeAudit.verdict}, rate=${report.noTradeAudit.noTradeRate}.
Rebate dependency: ${report.rebateDependencyAudit.dependencyLevel}, verdict=${report.rebateDependencyAudit.verdict}.
Churn risk: ${report.churnRiskAudit.churnRiskLevel}, verdict=${report.churnRiskAudit.verdict}.

## Expanded Results
Stability: ${report.expandedAudits.stability}.
Regime: ${report.expandedAudits.regime}.
Timeframe: ${report.expandedAudits.timeframe}.
Robustness: ${report.expandedAudits.robustness}.
Eligibility: ${report.expandedAudits.eligibility}.
Reasons: ${report.expandedAudits.reasons.join(", ") || "none"}.

## Gate
Allow Phase 28: ${String(report.allowPhase28)}.

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase27ExpandedPaperReplayArtifacts(report = buildPhase27ExpandedPaperReplayReport()): Phase27ExpandedPaperReplayReport {
  mkdirSync("k线数据分析/expanded_paper_replay_phase27", { recursive: true });
  mkdirSync("k线数据分析/indexes", { recursive: true });
  mkdirSync("k线数据分析/dossiers", { recursive: true });
  const source = JSON.parse(readFileSync("k线数据分析/indexes/phase26_relative_value_hedge_v4_3_report.json", "utf8")) as RelativeValueHedgeV43Report;
  writeFileSync(report.hedgeCycleJournal.path, `${JSON.stringify(source.acceptedPrimaryCycles, null, 2)}\n`);
  writeFileSync(report.combinedEquity.path, `${JSON.stringify(computeCombinedEquity(source.acceptedPrimaryCycles), null, 2)}\n`);
  writeFileSync(report.exposureSeries.path, `${JSON.stringify(source.acceptedPrimaryCycles.map((cycle) => ({ cycleId: cycle.cycleId, hedgeRatio: cycle.hedgeRatio, netExposurePct: cycle.netExposurePct, grossExposure: cycle.grossExposure })), null, 2)}\n`);
  writeFileSync(report.mismatchEvents.path, `${JSON.stringify(source.acceptedPrimaryCycles.flatMap((cycle) => cycle.executionMismatchCost > 0 ? [{ cycleId: cycle.cycleId, severity: "low", estimatedCost: cycle.executionMismatchCost }] : []), null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/phase27_expanded_paper_replay.json", `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync("k线数据分析/dossiers/phase27_expanded_dual_account_paper_replay.md", generatePhase27ExpandedPaperReplayDossier(report));
  return report;
}
