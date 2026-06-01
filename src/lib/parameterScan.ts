import { runBacktest } from "./backtest.ts";
import type { BacktestOptions, MultipleTestingLedger, OHLCVBar, PerformanceReport } from "./types.ts";

export interface ParameterScanResult {
  reports: PerformanceReport[];
  bestCandidates: PerformanceReport[];
  ledger: MultipleTestingLedger;
}

function cartesian<T extends Record<string, number>>(grid: Record<keyof T, number[]>): T[] {
  const keys = Object.keys(grid) as Array<keyof T>;
  const results: T[] = [];
  function walk(index: number, current: Partial<T>): void {
    const key = keys[index];
    if (!key) {
      results.push(current as T);
      return;
    }
    for (const value of grid[key] ?? []) walk(index + 1, { ...current, [key]: value });
  }
  walk(0, {});
  return results;
}

export function trendParameterGrid(): Array<Record<string, number>> {
  return cartesian({
    emaFast: [10, 20],
    emaSlow: [50, 100],
    adx: [18, 20, 25],
    volumeRatio: [1.2, 1.3, 1.5],
    stoploss: [0.008, 0.012, 0.018],
    takeprofit: [0.015, 0.025, 0.035]
  });
}

export function meanReversionParameterGrid(): Array<Record<string, number>> {
  return cartesian({
    rsiLow: [25, 30, 35],
    rsiHigh: [65, 70, 75],
    vwapDeviation: [1.2, 1.5, 2],
    stoploss: [0.008, 0.012, 0.015],
    takeprofit: [0.01, 0.015, 0.02]
  });
}

export function hedgeParameterGrid(): Array<Record<string, number>> {
  return cartesian({
    hedgeRatio: [0.8, 1, 1.2],
    maxGrossExposure: [1, 1.5, 2],
    maxNetExposure: [0.1, 0.2, 0.3],
    minEdgeAfterCost: [0.001, 0.0015, 0.0025],
    comboStopLoss: [0.01, 0.015, 0.02],
    comboTakeProfit: [0.006, 0.01, 0.015]
  });
}

export function runParameterScan(input: {
  bars: OHLCVBar[];
  strategyId: BacktestOptions["strategyId"];
  symbols?: string[];
  timeframes?: string[];
  limit?: number;
  outOfSamplePassed?: boolean;
}): ParameterScanResult {
  const grid =
    input.strategyId === "trend_momentum"
      ? trendParameterGrid()
      : input.strategyId === "mean_reversion"
        ? meanReversionParameterGrid()
        : hedgeParameterGrid();
  const selectedGrid = grid.slice(0, input.limit ?? grid.length);
  const reports = selectedGrid.map((params) => {
    return runBacktest(input.bars, { strategyId: input.strategyId, strategyParams: params });
  });
  const sorted = [...reports].sort((a, b) => b.netReturnAfterFunding - a.netReturnAfterFunding);
  const bestCandidates = sorted.filter((report) => report.verdict === "pass" || report.verdict === "weak").slice(0, 5);
  const topReturn = bestCandidates[0]?.netReturnAfterFunding ?? null;
  const nearBestCount =
    topReturn === null
      ? 0
      : reports.filter((report) => Math.abs(report.netReturnAfterFunding - topReturn) <= Math.max(0.000001, Math.abs(topReturn) * 0.05)).length;
  const singlePointBestWarning = bestCandidates.length > 0 && nearBestCount <= 1;
  const outOfSampleRejected = input.outOfSamplePassed === false;
  const ledger: MultipleTestingLedger = {
    testedStrategies: [input.strategyId],
    testedParameterSets: selectedGrid.length,
    testedSymbols: input.symbols ?? ["MOCK-USDT"],
    testedTimeframes: input.timeframes ?? ["5m"],
    selectedBest: bestCandidates.map((candidate) => `${candidate.strategyId}:${candidate.netReturnAfterFunding.toFixed(5)}`),
    rejectedCount: reports.filter((report) => report.verdict === "reject" || report.verdict === "reject_for_live").length,
    passedCount: bestCandidates.length,
    overfitWarning: selectedGrid.length > 100 || singlePointBestWarning || outOfSampleRejected,
    ledgerRequired: true,
    ledgerPresent: true,
    singlePointBestWarning,
    outOfSampleRejected
  };
  const finalBestCandidates = outOfSampleRejected
    ? bestCandidates.map((candidate) => ({ ...candidate, verdict: "reject" as const, reasons: [...candidate.reasons, "out_of_sample_failed"] }))
    : bestCandidates;
  return { reports, bestCandidates: finalBestCandidates, ledger };
}

export function markBestCandidatesUnreliableIfLedgerMissing(bestCandidates: PerformanceReport[], ledger?: MultipleTestingLedger): PerformanceReport[] {
  if (ledger?.ledgerPresent) return bestCandidates;
  return bestCandidates.map((candidate) => ({
    ...candidate,
    verdict: "unreliable",
    reasons: [...candidate.reasons, "multiple_testing_ledger_missing"]
  }));
}
