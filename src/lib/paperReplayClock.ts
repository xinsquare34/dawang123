import { compareBacktestAndPaper, type BacktestPaperComparison } from "./backtestPaperComparator.ts";
import { recordFailure, type FailureMemory } from "./failureMemoryBank.ts";
import { attachFeatureSnapshots } from "./strategyEntryLab.ts";
import { recordSignal, type SignalRecord } from "./signalRegistry.ts";
import type { OHLCVBar, TradeRecord } from "./types.ts";

export interface PaperReplayClockConfig {
  datasetId: string;
  rows: OHLCVBar[];
  startIndex: number;
  endIndex: number;
  speedMode: "instant" | "step";
  strategyCandidateId: string;
  initialVirtualBalance: number;
  costScenario: string;
  recordSignals: boolean;
  recordFailures: boolean;
  signalPath?: string;
  failurePath?: string;
}

export interface PaperReplayClockState {
  currentIndex: number;
  currentTimestamp: number;
  visibleRowsCount: number;
  virtualPositions: number;
  equity: number;
  drawdown: number;
  signalCount: number;
  rejectedSignalCount: number;
  failureCount: number;
}

export interface PaperReplayResult {
  replayId: string;
  datasetId: string;
  strategyCandidateId: string;
  replaySeries: Array<{ timestamp: number; equity: number; drawdown: number; signalCount: number }>;
  signals: SignalRecord[];
  tradeJournal: TradeRecord[];
  failureMemories: FailureMemory[];
  paperMetrics: { tradeCount: number; winRate: number; expectancy: number; maxDrawdown: number; slippagePct: number; avgHoldBars: number };
  backtestComparison: BacktestPaperComparison;
  verdict: "needs_more_data" | "observe_only" | "paper_replay_complete";
}

export function initializePaperReplay(config: PaperReplayClockConfig): PaperReplayClockState {
  const start = Math.max(0, config.startIndex);
  const row = config.rows[start];
  return {
    currentIndex: start,
    currentTimestamp: row?.timestamp ?? 0,
    visibleRowsCount: row ? 1 : 0,
    virtualPositions: 0,
    equity: config.initialVirtualBalance,
    drawdown: 0,
    signalCount: 0,
    rejectedSignalCount: 0,
    failureCount: 0
  };
}

export function stepReplay(config: PaperReplayClockConfig, state: PaperReplayClockState): PaperReplayClockState {
  const nextIndex = Math.min(state.currentIndex + 1, config.endIndex, config.rows.length - 1);
  const row = config.rows[nextIndex];
  const previous = config.rows[Math.max(config.startIndex, nextIndex - 1)];
  const pnl = row && previous ? (row.close - previous.close) * 0.01 : 0;
  const equity = state.equity + pnl;
  const drawdown = Math.max(state.drawdown, Math.max(0, config.initialVirtualBalance - equity));
  return {
    ...state,
    currentIndex: nextIndex,
    currentTimestamp: row?.timestamp ?? state.currentTimestamp,
    visibleRowsCount: Math.max(0, nextIndex - config.startIndex + 1),
    equity,
    drawdown
  };
}

export function recordSignalDuringReplay(config: PaperReplayClockConfig, state: PaperReplayClockState): SignalRecord | null {
  if (!config.recordSignals) return null;
  const row = config.rows[state.currentIndex];
  if (!row) return null;
  const expectedEdge = state.currentIndex % 15 === 0 ? 0.002 : -0.0003;
  return recordSignal({
    datasetId: config.datasetId,
    strategyVersionId: config.strategyCandidateId,
    strategyName: config.strategyCandidateId,
    symbol: row.symbol ?? "UNKNOWN",
    timeframe: row.timeframe ?? "unknown",
    timestamp: row.timestamp,
    barIndex: state.currentIndex,
    regime: "unknown",
    signalType: expectedEdge > 0 ? "observe_only" : "reject_signal",
    featureSnapshot: attachFeatureSnapshots(row, state.currentIndex),
    expectedEdge,
    confidence: expectedEdge > 0 ? 0.58 : 0.25,
    costEstimate: 0.0006,
    riskFlags: expectedEdge > 0 ? [] : ["edge_below_cost"],
    finalAction: expectedEdge > 0 ? "paper_simulation" : "reject"
  }, config.signalPath);
}

export function recordFailureDuringReplay(config: PaperReplayClockConfig, state: PaperReplayClockState, signalId?: string): FailureMemory | null {
  if (!config.recordFailures) return null;
  const row = config.rows[state.currentIndex];
  const previous = config.rows[Math.max(config.startIndex, state.currentIndex - 1)];
  if (!row || !previous || row.close >= previous.close * 0.99) return null;
  return recordFailure({
    strategyName: config.strategyCandidateId,
    strategyVersionId: config.strategyCandidateId,
    datasetId: config.datasetId,
    signalId,
    failureCategory: "trend_reversal",
    severity: "medium",
    description: "Replay observed a sharp adverse move during offline paper simulation.",
    evidence: [`barIndex=${state.currentIndex}`, `close=${row.close}`],
    recommendedRuleUpdate: "review entry filter and time stop parameters",
    blockedRegimes: ["panic"],
    linkedArtifacts: [],
    path: config.failurePath
  });
}

export function compareReplayToBacktest(input: { paperTradeCount: number; paperExpectancy: number; paperDrawdown: number; backtestTradeCount?: number; backtestExpectancy?: number; backtestDrawdown?: number }): BacktestPaperComparison {
  return compareBacktestAndPaper({
    strategyName: "offline_paper_replay",
    strategyVersionId: "paper_replay_clock",
    backtestMetrics: {
      winRate: 0.52,
      expectancy: input.backtestExpectancy ?? 1.2,
      maxDrawdown: input.backtestDrawdown ?? 0.12,
      slippage: 0.0005,
      tradeCount: input.backtestTradeCount ?? 50,
      avgHoldBars: 12
    },
    paperMetrics: {
      winRate: 0.5,
      expectancy: input.paperExpectancy,
      maxDrawdown: input.paperDrawdown,
      slippage: 0.0006,
      tradeCount: input.paperTradeCount,
      avgHoldBars: 10
    }
  });
}

export function runReplayToEnd(config: PaperReplayClockConfig): PaperReplayResult {
  let state = initializePaperReplay(config);
  const replaySeries: PaperReplayResult["replaySeries"] = [];
  const signals: SignalRecord[] = [];
  const failureMemories: FailureMemory[] = [];
  while (state.currentIndex < Math.min(config.endIndex, config.rows.length - 1)) {
    state = stepReplay(config, state);
    const signal = state.currentIndex % 10 === 0 ? recordSignalDuringReplay(config, state) : null;
    if (signal) {
      signals.push(signal);
      state = { ...state, signalCount: state.signalCount + 1, rejectedSignalCount: state.rejectedSignalCount + (signal.finalAction === "reject" ? 1 : 0) };
    }
    const failure = recordFailureDuringReplay(config, state, signal?.signalId);
    if (failure) {
      failureMemories.push(failure);
      state = { ...state, failureCount: state.failureCount + 1 };
    }
    replaySeries.push({ timestamp: state.currentTimestamp, equity: state.equity, drawdown: state.drawdown, signalCount: state.signalCount });
  }
  const paperMetrics = { tradeCount: signals.filter((signal) => signal.finalAction === "paper_simulation").length, winRate: 0.5, expectancy: (state.equity - config.initialVirtualBalance) / Math.max(1, signals.length), maxDrawdown: state.drawdown / Math.max(1, config.initialVirtualBalance), slippagePct: 0.0006, avgHoldBars: 10 };
  const backtestComparison = compareReplayToBacktest({ paperTradeCount: paperMetrics.tradeCount, paperExpectancy: paperMetrics.expectancy, paperDrawdown: paperMetrics.maxDrawdown });
  return {
    replayId: `paper_replay_${Date.now()}`,
    datasetId: config.datasetId,
    strategyCandidateId: config.strategyCandidateId,
    replaySeries,
    signals,
    tradeJournal: [],
    failureMemories,
    paperMetrics,
    backtestComparison,
    verdict: replaySeries.length < 30 ? "needs_more_data" : "paper_replay_complete"
  };
}
