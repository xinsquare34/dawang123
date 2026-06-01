import { join } from "node:path";
import type { DatasetManifest } from "./datasetManifest.ts";
import { DEFAULT_EXIT_RULES, evaluateExitRule, rankExitRulesByRobustness, type ExitLabResult } from "./exitStrategyLab.ts";
import { buildSyntheticBreakoutObservations, evaluateFakeBreakoutFilter, type FakeBreakoutFilterResult } from "./fakeBreakoutFilterLab.ts";
import { runFeeRebateScenarioMatrix, type FeeRebateScenarioMatrixResult } from "./feeRebateScenarioMatrix.ts";
import { bridgeCandidateFailuresToMemory, bridgeFakeBreakoutFailuresToMemory, bridgeReplayFailuresToMemory, summarizeFailureMemoryBridge, validateFailureMemoryCoverage, type FailureMemoryBridgeReport } from "./failureMemoryBridge.ts";
import { saveMatrixResult, type MatrixArtifactRecord } from "./matrixResultStore.ts";
import { saveCandidateRanking, type CandidateRankingArtifact } from "./candidateRankingStore.ts";
import { initializePaperReplay, runReplayToEnd, type PaperReplayResult } from "./paperReplayClock.ts";
import { savePaperReplayResult, type PaperReplayArtifact } from "./paperReplayStore.ts";
import { DEFAULT_SIZING_RULES, compareSizingRules, evaluateSizingRule, type PositionSizingResult } from "./positionSizingLab.ts";
import { bridgeEntrySignalsToRegistry, bridgeReplaySignalsToRegistry, summarizeSignalRegistryBridge, type SignalRegistryBridgeReport } from "./signalRegistryBridge.ts";
import { runStoplossMatrix, type StoplossMatrixResult } from "./stoplossMatrix.ts";
import { createStrategyCandidate, rankStrategyCandidates, summarizeCandidateRanking, type StrategyCandidate } from "./strategyCandidateRanking.ts";
import { DEFAULT_ENTRY_RULES, evaluateEntryRules, generateEntrySignals, type EntryLabResult } from "./strategyEntryLab.ts";
import { runTakeprofitMatrix, type TakeprofitMatrixResult } from "./takeprofitMatrix.ts";
import { runTimeStopMatrix, type TimeStopMatrixResult } from "./timeStopMatrix.ts";
import { runTrailingStopMatrix, type TrailingStopMatrixResult } from "./trailingStopMatrix.ts";
import type { OHLCVBar } from "./types.ts";

export interface StrategyLabPipelineConfig {
  datasetId: string;
  datasetRows: OHLCVBar[];
  datasetManifest?: DatasetManifest;
  strategyFamily: string;
  strategyVersionId: string;
  costScenario: string;
  rebateRates: number[];
  runEntryLab: boolean;
  runExitLab: boolean;
  runStoplossMatrix: boolean;
  runTakeprofitMatrix: boolean;
  runTrailingStopMatrix: boolean;
  runTimeStopMatrix: boolean;
  runPositionSizingLab: boolean;
  runFeeRebateMatrix: boolean;
  runFakeBreakoutLab: boolean;
  runCandidateRanking: boolean;
  runPaperReplay: boolean;
  outputDir: string;
  artifactDirs?: {
    matrixResultsDir?: string | undefined;
    candidateRankingsDir?: string | undefined;
    paperReplaysDir?: string | undefined;
  } | undefined;
}

export interface StrategyLabPipelineResult {
  pipelineId: string;
  datasetId: string;
  strategyVersionId: string;
  entryLabResult: EntryLabResult[];
  exitLabResult: ExitLabResult[];
  stoplossMatrixResult: StoplossMatrixResult | null;
  takeprofitMatrixResult: TakeprofitMatrixResult | null;
  trailingStopMatrixResult: TrailingStopMatrixResult | null;
  timeStopMatrixResult: TimeStopMatrixResult | null;
  positionSizingResult: PositionSizingResult[];
  feeRebateMatrixResult: FeeRebateScenarioMatrixResult | null;
  fakeBreakoutFilterResult: FakeBreakoutFilterResult | null;
  candidateRankingResult: StrategyCandidate[];
  paperReplayResult: PaperReplayResult | null;
  signalRegistrySummary: SignalRegistryBridgeReport;
  failureMemorySummary: FailureMemoryBridgeReport;
  artifactRecords: Array<MatrixArtifactRecord | CandidateRankingArtifact | PaperReplayArtifact>;
  finalVerdict: "blocked" | "needs_more_data" | "observe_only" | "paper_replay_candidate";
  warnings: string[];
  blockingReasons: string[];
}

function grossPnL(rows: OHLCVBar[]): number {
  if (rows.length < 2) return 0;
  return rows.at(-1)!.close - rows[0]!.close;
}

function notional(rows: OHLCVBar[]): number {
  return Math.max(1, rows.slice(0, 50).reduce((sum, row) => sum + row.close * Math.max(1, row.volume), 0) / Math.max(1, Math.min(rows.length, 50)));
}

function matrixWarningForSingleParameterBest(result: StoplossMatrixResult | TakeprofitMatrixResult | null): string[] {
  if (!result) return [];
  return result.stableRegion.length <= 1 ? ["matrix_single_point_best_warning"] : [];
}

export function runStrategyLabPipeline(config: StrategyLabPipelineConfig): StrategyLabPipelineResult {
  if (config.datasetRows.length === 0) {
    return {
      pipelineId: `strategy_lab_${Date.now()}`,
      datasetId: config.datasetId,
      strategyVersionId: config.strategyVersionId,
      entryLabResult: [],
      exitLabResult: [],
      stoplossMatrixResult: null,
      takeprofitMatrixResult: null,
      trailingStopMatrixResult: null,
      timeStopMatrixResult: null,
      positionSizingResult: [],
      feeRebateMatrixResult: null,
      fakeBreakoutFilterResult: null,
      candidateRankingResult: [],
      paperReplayResult: null,
      signalRegistrySummary: { expectedSignalCount: 0, recordedSignalCount: 0, rejectedSignalCount: 0, missingSignalCount: 0, bySignalType: {}, byRegime: {}, verdict: "warning", warnings: ["dataset_rows_missing"] },
      failureMemorySummary: { expectedFailureCount: 0, recordedFailureCount: 0, byCategory: {}, bySeverity: {}, missingFailureCount: 0, verdict: "warning", warnings: ["dataset_rows_missing"] },
      artifactRecords: [],
      finalVerdict: "blocked",
      warnings: [],
      blockingReasons: ["dataset_rows_missing"]
    };
  }

  const pipelineId = `strategy_lab_${Date.now()}`;
  const warnings: string[] = [];
  const artifactRecords: StrategyLabPipelineResult["artifactRecords"] = [];
  const matrixRoot = config.artifactDirs?.matrixResultsDir ?? config.outputDir;
  const rankingRoot = config.artifactDirs?.candidateRankingsDir ?? config.outputDir;
  const replayRoot = config.artifactDirs?.paperReplaysDir ?? config.outputDir;
  if (config.datasetManifest?.sourceType === "synthetic") warnings.push("synthetic_dataset_cap");
  if (config.datasetManifest?.sourceType === "user_offline" && config.datasetManifest.provenanceStatus !== "valid") warnings.push("weak_provenance_cap");

  const entryLabResult = config.runEntryLab ? evaluateEntryRules({ rows: config.datasetRows, datasetId: config.datasetId }) : [];
  const entrySignals = config.runEntryLab ? generateEntrySignals({
    rows: config.datasetRows,
    datasetId: config.datasetId,
    strategyVersionId: config.strategyVersionId,
    strategyName: config.strategyFamily,
    rule: DEFAULT_ENTRY_RULES.find((rule) => rule.strategyFamily === config.strategyFamily) ?? DEFAULT_ENTRY_RULES[0]!,
    signalPath: join(config.outputDir, `${pipelineId}_entry_signals.json`)
  }) : [];
  const exitLabResult = config.runExitLab ? rankExitRulesByRobustness(DEFAULT_EXIT_RULES.map((rule) => evaluateExitRule({ rule, datasetId: config.datasetId, simulatedTradeCount: Math.floor(config.datasetRows.length / 20) }))) : [];

  const stoplossMatrixResult = config.runStoplossMatrix ? runStoplossMatrix() : null;
  const takeprofitMatrixResult = config.runTakeprofitMatrix ? runTakeprofitMatrix() : null;
  const trailingStopMatrixResult = config.runTrailingStopMatrix ? runTrailingStopMatrix() : null;
  const timeStopMatrixResult = config.runTimeStopMatrix ? runTimeStopMatrix() : null;
  warnings.push(...matrixWarningForSingleParameterBest(stoplossMatrixResult), ...matrixWarningForSingleParameterBest(takeprofitMatrixResult));
  if (stoplossMatrixResult) artifactRecords.push(saveMatrixResult({ matrixType: "stoploss", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: stoplossMatrixResult, verdict: stoplossMatrixResult.verdict, root: matrixRoot }));
  if (takeprofitMatrixResult) artifactRecords.push(saveMatrixResult({ matrixType: "takeprofit", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: takeprofitMatrixResult, verdict: takeprofitMatrixResult.verdict, root: matrixRoot }));
  if (trailingStopMatrixResult) artifactRecords.push(saveMatrixResult({ matrixType: "trailing_stop", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: trailingStopMatrixResult, verdict: trailingStopMatrixResult.verdict, root: matrixRoot }));
  if (timeStopMatrixResult) artifactRecords.push(saveMatrixResult({ matrixType: "time_stop", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: timeStopMatrixResult, verdict: timeStopMatrixResult.verdict, root: matrixRoot }));

  const positionSizingResult = config.runPositionSizingLab ? compareSizingRules(DEFAULT_SIZING_RULES.map((rule) => evaluateSizingRule({ rule, currentRegime: "unknown" }))) : [];
  if (positionSizingResult.length > 0) artifactRecords.push(saveMatrixResult({ matrixType: "position_sizing", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: positionSizingResult, verdict: positionSizingResult.some((result) => result.verdict === "blocked") ? "blocked" : "pass", root: matrixRoot }));

  const feeRebateMatrixResult = config.runFeeRebateMatrix ? runFeeRebateScenarioMatrix({ grossPnL: grossPnL(config.datasetRows), notional: notional(config.datasetRows), slippageCost: Math.abs(grossPnL(config.datasetRows)) * 0.1 }) : null;
  if (feeRebateMatrixResult) {
    artifactRecords.push(saveMatrixResult({ matrixType: "fee_rebate", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: feeRebateMatrixResult, verdict: feeRebateMatrixResult.verdict, warnings: feeRebateMatrixResult.verdict === "rebate_dependent" ? ["rebate_dependency_high"] : [], root: matrixRoot }));
    if (feeRebateMatrixResult.verdict === "rebate_dependent") warnings.push("rebate_dependency_high");
  }

  const fakeBreakoutFilterResult = config.runFakeBreakoutLab ? evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() }) : null;
  if (fakeBreakoutFilterResult) artifactRecords.push(saveMatrixResult({ matrixType: "fake_breakout", datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, result: fakeBreakoutFilterResult, verdict: fakeBreakoutFilterResult.verdict, root: matrixRoot }));

  const candidateRankingResult = config.runCandidateRanking ? rankStrategyCandidates([
    createStrategyCandidate({
      candidateId: `${config.strategyFamily}_${config.datasetId}_candidate_0`,
      strategyFamily: config.strategyFamily,
      entryRuleId: entryLabResult[0]?.ruleId ?? "entry_not_run",
      exitRuleIds: exitLabResult.slice(0, 2).map((result) => result.exitRuleId),
      stoplossConfig: { fixedStopLossPct: stoplossMatrixResult?.bestByNetAfterCost?.fixedStopLossPct ?? 0.012 },
      takeprofitConfig: { takeProfitPct: takeprofitMatrixResult?.bestByExpectancy?.takeProfitPct ?? 0.02 },
      trailingConfig: { trailingStartPct: trailingStopMatrixResult?.bestByTrendCapture?.trailingStartPct ?? 0.012 },
      timeStopConfig: { maxHoldBars: timeStopMatrixResult?.bestMaxHoldBars ?? 12 },
      sizingRuleId: positionSizingResult[0]?.ruleId ?? "sizing_not_run",
      costScenario: config.costScenario,
      datasets: [config.datasetId],
      scoreInputs: {
        netAfterCost: grossPnL(config.datasetRows),
        maxDrawdown: 0.12,
        stabilityScore: config.datasetManifest?.sourceType === "user_offline" ? 62 : 40,
        crossRegimeScore: 45,
        multiTimeframeScore: 35,
        executionFragilityScore: feeRebateMatrixResult?.verdict === "rebate_dependent" ? 65 : 35,
        rebateDependencyScore: feeRebateMatrixResult?.verdict === "rebate_dependent" ? 0.8 : 0.25,
        failureCount: fakeBreakoutFilterResult?.rejectedBreakouts ?? 0,
        riskBudgetBreaches: positionSizingResult.some((result) => result.verdict === "blocked") ? 1 : 0
      }
    })
  ]) : [];
  const rankingArtifact = candidateRankingResult.length > 0 ? saveCandidateRanking({ datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, candidates: candidateRankingResult, root: rankingRoot }) : null;
  if (rankingArtifact) artifactRecords.push(rankingArtifact);

  const paperReplayResult = config.runPaperReplay ? runReplayToEnd({
    datasetId: config.datasetId,
    rows: config.datasetRows,
    startIndex: 0,
    endIndex: Math.min(config.datasetRows.length - 1, 120),
    speedMode: "instant",
    strategyCandidateId: candidateRankingResult[0]?.candidateId ?? `${config.strategyFamily}_candidate`,
    initialVirtualBalance: 10000,
    costScenario: config.costScenario,
    recordSignals: true,
    recordFailures: true,
    signalPath: join(config.outputDir, `${pipelineId}_replay_signals.json`),
    failurePath: join(config.outputDir, `${pipelineId}_replay_failures.json`)
  }) : null;
  const replayArtifact = paperReplayResult ? savePaperReplayResult({ result: paperReplayResult, root: replayRoot }) : null;
  if (replayArtifact) artifactRecords.push(replayArtifact);

  const signalRegistrySummary = paperReplayResult ? bridgeReplaySignalsToRegistry(paperReplayResult) : bridgeEntrySignalsToRegistry(entrySignals);
  const candidateFailures = candidateRankingResult.length > 0 ? bridgeCandidateFailuresToMemory({ candidates: candidateRankingResult, datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, strategyName: config.strategyFamily, path: join(config.outputDir, `${pipelineId}_candidate_failures.json`) }) : [];
  const breakoutFailures = fakeBreakoutFilterResult ? bridgeFakeBreakoutFailuresToMemory({ result: fakeBreakoutFilterResult, datasetId: config.datasetId, strategyVersionId: config.strategyVersionId, strategyName: config.strategyFamily, path: join(config.outputDir, `${pipelineId}_breakout_failures.json`) }) : [];
  const replayFailureReport = paperReplayResult ? bridgeReplayFailuresToMemory(paperReplayResult) : validateFailureMemoryCoverage({ expectedFailureCount: 0, recordedFailures: [] });
  const allFailures = [...candidateFailures, ...breakoutFailures, ...(paperReplayResult?.failureMemories ?? [])];
  const failureMemorySummary = validateFailureMemoryCoverage({ expectedFailureCount: replayFailureReport.expectedFailureCount + candidateFailures.length + breakoutFailures.length, recordedFailures: allFailures });
  if (!paperReplayResult || paperReplayResult.signals.length === 0) warnings.push("paper_replay_without_signals");

  const topVerdict = candidateRankingResult[0]?.verdict;
  const finalVerdict: StrategyLabPipelineResult["finalVerdict"] =
    warnings.includes("rebate_dependency_high") ? "observe_only"
      : topVerdict === "paper_replay_candidate" ? "paper_replay_candidate"
        : topVerdict === "reject" ? "observe_only"
          : config.datasetRows.length < 50 ? "needs_more_data"
            : "observe_only";

  return {
    pipelineId,
    datasetId: config.datasetId,
    strategyVersionId: config.strategyVersionId,
    entryLabResult,
    exitLabResult,
    stoplossMatrixResult,
    takeprofitMatrixResult,
    trailingStopMatrixResult,
    timeStopMatrixResult,
    positionSizingResult,
    feeRebateMatrixResult,
    fakeBreakoutFilterResult,
    candidateRankingResult,
    paperReplayResult,
    signalRegistrySummary,
    failureMemorySummary,
    artifactRecords,
    finalVerdict,
    warnings: [...new Set([...warnings, ...signalRegistrySummary.warnings, ...failureMemorySummary.warnings])],
    blockingReasons: []
  };
}

export function validateStrategyLabPipelineResult(result: StrategyLabPipelineResult): { verdict: "pass" | "warning" | "blocked"; reasons: string[] } {
  const reasons = [
    ...(result.blockingReasons.length > 0 ? result.blockingReasons : []),
    ...(result.artifactRecords.length === 0 ? ["strategy_lab_artifacts_missing"] : []),
    ...(result.signalRegistrySummary.verdict === "blocked" ? ["signal_registry_bridge_blocked"] : []),
    ...(result.failureMemorySummary.verdict === "blocked" ? ["failure_memory_bridge_blocked"] : [])
  ];
  return { verdict: result.blockingReasons.length > 0 || result.signalRegistrySummary.verdict === "blocked" ? "blocked" : reasons.length > 0 || result.warnings.length > 0 ? "warning" : "pass", reasons };
}

export function summarizeStrategyLabPipeline(result: StrategyLabPipelineResult): string {
  const candidateSummary = summarizeCandidateRanking(result.candidateRankingResult);
  return `pipeline=${result.pipelineId}; verdict=${result.finalVerdict}; candidates=${candidateSummary.total}; artifacts=${result.artifactRecords.length}; ${summarizeSignalRegistryBridge(result.signalRegistrySummary)}; ${summarizeFailureMemoryBridge(result.failureMemorySummary)}`;
}
