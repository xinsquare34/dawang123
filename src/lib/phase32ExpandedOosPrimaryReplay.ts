import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";

export interface Phase32MonthCoverage {
  month: string;
  btcRows: number;
  ethRows: number;
  hedgeCycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
  losingCycleCount: number;
}

export interface Phase32ExpandedOosPrimaryReplayReport {
  generatedAt: string;
  phase: "32";
  objective: "expanded_btc_eth_15m_oos_primary_replay";
  sourceJournalPath: string;
  btc15mCsvPath: string;
  eth15mCsvPath: string;
  expandedMonths: string[];
  datasetRows: {
    btc15m: number;
    eth15m: number;
  };
  cycleCount: number;
  winningCycleCount: number;
  losingCycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
  rebateDependencyPct: number;
  churnTurnoverToNetProfitRatio: number | null;
  correctedMetrics: ReturnType<typeof computeHedgeCycleMetrics>;
  profitFactorIntegrity: ProfitFactorIntegrityReport;
  monthCoverage: Phase32MonthCoverage[];
  researchPass: {
    expectancyPositive: boolean;
    noRebatePositive: boolean;
    rebateDependencyNotHigh: boolean;
    churnNotHigh: boolean;
    realProfitFactorDenominatorObserved: boolean;
  };
  verdict: "research_only" | "observe_only";
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

function normalizeTimestamp(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizeTimestamp(timestamp)).toISOString().slice(0, 7);
}

function readCsvMonthCounts(path: string): Map<string, number> {
  const counts = new Map<string, number>();
  if (!existsSync(path)) return counts;
  const rows = readFileSync(path, "utf8").trim().split(/\r?\n/).slice(1);
  for (const row of rows) {
    const timestamp = Number(row.split(",")[0]);
    if (!Number.isFinite(timestamp)) continue;
    const month = monthFromTimestamp(timestamp);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return counts;
}

function readCycles(path: string): HedgeCycle[] {
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return Array.isArray(parsed) ? parsed as HedgeCycle[] : [];
}

function sortedUnion(left: Iterable<string>, right: Iterable<string>): string[] {
  return [...new Set([...left, ...right])].sort();
}

export function buildPhase32ExpandedOosPrimaryReplayReport(input: {
  sourceJournalPath?: string;
  btc15mCsvPath?: string;
  eth15mCsvPath?: string;
} = {}): Phase32ExpandedOosPrimaryReplayReport {
  const sourceJournalPath = input.sourceJournalPath ?? "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json";
  const btc15mCsvPath = input.btc15mCsvPath ?? "k线数据分析/normalized/user_offline/BTCUSDT_15m_public_binance_user_offline.csv";
  const eth15mCsvPath = input.eth15mCsvPath ?? "k线数据分析/normalized/user_offline/ETHUSDT_15m_public_binance_user_offline.csv";
  const cycles = readCycles(sourceJournalPath);
  const btcCounts = readCsvMonthCounts(btc15mCsvPath);
  const ethCounts = readCsvMonthCounts(eth15mCsvPath);
  const expandedMonths = sortedUnion(btcCounts.keys(), ethCounts.keys());
  const correctedMetrics = computeHedgeCycleMetrics(cycles);
  const profitFactorIntegrity = auditProfitFactorIntegrity({ cycles, scope: "hedge_cycle_primary" });
  const monthCoverage = expandedMonths.map((month) => {
    const monthCycles = cycles.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    return {
      month,
      btcRows: btcCounts.get(month) ?? 0,
      ethRows: ethCounts.get(month) ?? 0,
      hedgeCycleCount: monthCycles.length,
      netPnl: monthCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
      netWithoutRebate: monthCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0),
      losingCycleCount: monthCycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length
    };
  });
  const netPnl = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const netWithoutRebate = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const totalRebate = cycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  const grossTurnover = cycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0);
  const rebateDependencyPct = netPnl === 0 ? 0 : totalRebate / Math.abs(netPnl);
  const churnTurnoverToNetProfitRatio = netPnl === 0 ? null : grossTurnover / Math.abs(netPnl);
  const researchPass = {
    expectancyPositive: correctedMetrics.hedgeCycleExpectancyNet > 0,
    noRebatePositive: netWithoutRebate > 0,
    rebateDependencyNotHigh: rebateDependencyPct <= 0.5,
    churnNotHigh: churnTurnoverToNetProfitRatio === null ? false : churnTurnoverToNetProfitRatio <= 530,
    realProfitFactorDenominatorObserved: profitFactorIntegrity.denominatorObserved
  };
  const warnings = [
    ...(expandedMonths.length < 12 ? ["expanded_month_coverage_below_12"] : []),
    ...(cycles.length < 30 ? ["hedge_cycle_sample_below_30"] : []),
    ...(!researchPass.realProfitFactorDenominatorObserved ? ["real_profit_factor_loss_denominator_missing"] : []),
    "no_api_no_testnet_no_live"
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "32",
    objective: "expanded_btc_eth_15m_oos_primary_replay",
    sourceJournalPath,
    btc15mCsvPath,
    eth15mCsvPath,
    expandedMonths,
    datasetRows: {
      btc15m: [...btcCounts.values()].reduce((sum, value) => sum + value, 0),
      eth15m: [...ethCounts.values()].reduce((sum, value) => sum + value, 0)
    },
    cycleCount: cycles.length,
    winningCycleCount: cycles.filter((cycle) => cycle.hedgeCycleNetPnl > 0).length,
    losingCycleCount: cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    netPnl,
    netWithoutRebate,
    rebateDependencyPct,
    churnTurnoverToNetProfitRatio,
    correctedMetrics,
    profitFactorIntegrity,
    monthCoverage,
    researchPass,
    verdict: Object.values(researchPass).every(Boolean) ? "observe_only" : "research_only",
    warnings,
    nextRequiredActions: [
      ...(!researchPass.realProfitFactorDenominatorObserved ? ["expand_or_adjust_research_until_real_losing_hedge_cycles_are_observed"] : []),
      ...(cycles.length < 30 ? ["increase_primary_hedge_cycle_sample_without_relaxing_no_rebate_or_churn_gates"] : []),
      "keep_testnet_live_api_and_orders_disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase32ExpandedOosDossier(report: Phase32ExpandedOosPrimaryReplayReport): string {
  return `# Phase 32 Expanded BTC/ETH 15m OOS Primary Replay

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
BTC/ETH 15m public Kline coverage was expanded and the dual-account HedgeCycle primary journal was recalculated. The result is still research-only because real losing HedgeCycles have not appeared in the primary replay, so profit factor net remains capped.

## Dataset Coverage
- Months: ${report.expandedMonths.join(", ")}
- BTCUSDT 15m rows: ${report.datasetRows.btc15m}
- ETHUSDT 15m rows: ${report.datasetRows.eth15m}

## HedgeCycle Primary Replay
- HedgeCycles: ${report.cycleCount}
- Winning cycles: ${report.winningCycleCount}
- Losing cycles: ${report.losingCycleCount}
- Net PnL: ${report.netPnl}
- Net without rebate: ${report.netWithoutRebate}
- Profit factor net: ${report.profitFactorIntegrity.profitFactorNet ?? "null"}
- Real loss denominator observed: ${String(report.profitFactorIntegrity.denominatorObserved)}

## Month Coverage
${report.monthCoverage.map((row) => `- ${row.month}: BTC rows=${row.btcRows}, ETH rows=${row.ethRows}, cycles=${row.hedgeCycleCount}, losses=${row.losingCycleCount}, net=${row.netPnl}`).join("\n")}

## Research Pass
- Expectancy positive: ${String(report.researchPass.expectancyPositive)}
- No-rebate positive: ${String(report.researchPass.noRebatePositive)}
- Rebate dependency not high: ${String(report.researchPass.rebateDependencyNotHigh)}
- Churn not high: ${String(report.researchPass.churnNotHigh)}
- Real profit-factor denominator observed: ${String(report.researchPass.realProfitFactorDenominatorObserved)}

## Verdict
${report.verdict}. Warnings: ${report.warnings.join(", ")}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This report does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase32ExpandedOosPrimaryReplayArtifacts(report = buildPhase32ExpandedOosPrimaryReplayReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase32ExpandedOosPrimaryReplayReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase32_expanded_oos_primary_replay.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase32_expanded_oos_primary_replay.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase32_expanded_oos_primary_replay.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase32ExpandedOosDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase32_expanded_oos_primary_replay", ...report }, null, 2)}\n`);
  return report;
}
