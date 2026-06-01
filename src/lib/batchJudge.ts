import { runBacktestFromOhlcv } from "./backtest.ts";
import type { DatasetMeta } from "./datasetRegistry.ts";
import type { BacktestOptions, OHLCVBar, PerformanceReport } from "./types.ts";

export interface BatchDatasetInput {
  meta: DatasetMeta;
  rows: OHLCVBar[];
}

export interface BatchJudgmentReport {
  datasetCount: number;
  strategyCount: number;
  parameterSetCount: number;
  passedCount: number;
  rejectedCount: number;
  needsMoreDataCount: number;
  observeOnlyCount: number;
  paperSimulationCount: number;
  topCandidates: PerformanceReport[];
  rejectedReasonsSummary: Record<string, number>;
  overfitWarnings: string[];
  rebateDependencyWarnings: string[];
}

function addReason(summary: Record<string, number>, reason: string): void {
  summary[reason] = (summary[reason] ?? 0) + 1;
}

export function runBatchJudgment(input: {
  datasets: BatchDatasetInput[];
  strategies: BacktestOptions["strategyId"][];
  parameterSets: Array<Record<string, number>>;
  baseConfig?: Partial<BacktestOptions>;
}): BatchJudgmentReport {
  const reports: PerformanceReport[] = [];
  const rejectedReasonsSummary: Record<string, number> = {};
  const overfitWarnings: string[] = [];
  const rebateDependencyWarnings: string[] = [];

  for (const dataset of input.datasets) {
    for (const strategy of input.strategies) {
      for (const params of input.parameterSets) {
        const report = runBacktestFromOhlcv(dataset.rows, {
          ...input.baseConfig,
          strategyId: strategy,
          strategyParams: params
        });
        reports.push(report);
        for (const reason of report.reasons) addReason(rejectedReasonsSummary, reason);
        if (report.tradeCount < 50) overfitWarnings.push(`${dataset.meta.id}:${strategy}:sample_too_small`);
        if (report.rebateDependencyScore > 0.5) rebateDependencyWarnings.push(`${dataset.meta.id}:${strategy}:rebate_dependency_high`);
      }
    }
  }

  const passedCount = reports.filter((report) => report.verdict === "pass").length;
  const rejectedCount = reports.filter((report) => report.verdict === "reject" || report.verdict === "reject_for_live").length;
  const needsMoreDataCount = reports.filter((report) => report.verdict === "needs_more_data").length;
  const observeOnlyCount = reports.filter((report) => report.verdict === "weak" || report.verdict === "sample_too_small").length;
  const paperSimulationCount = reports.filter((report) => report.verdict === "pass" && report.safety.blocked === false).length;
  const topCandidates = [...reports]
    .sort((a, b) => b.netReturnAfterFunding - a.netReturnAfterFunding)
    .slice(0, 5);

  return {
    datasetCount: input.datasets.length,
    strategyCount: input.strategies.length,
    parameterSetCount: input.parameterSets.length,
    passedCount,
    rejectedCount,
    needsMoreDataCount,
    observeOnlyCount,
    paperSimulationCount,
    topCandidates,
    rejectedReasonsSummary,
    overfitWarnings,
    rebateDependencyWarnings
  };
}
