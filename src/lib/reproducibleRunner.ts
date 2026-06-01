import { createHash } from "node:crypto";
import { runBacktestFromOhlcv } from "./backtest.ts";
import { getExperimentById, type ExperimentRecord } from "./experimentRegistry.ts";
import type { BacktestOptions, OHLCVBar, PerformanceReport } from "./types.ts";

export interface ExperimentRunConfig {
  experimentId: string;
  strategyVersionId: string;
  datasetIds: string[];
  parameterSet: Record<string, number>;
  randomSeed: number;
  costScenario: string;
  validationConfig: Record<string, number | string | boolean>;
  permutationConfig: Record<string, number | string | boolean>;
  walkForwardConfig: Record<string, number | string | boolean>;
  promotionGateConfig: Record<string, number | string | boolean>;
}

export interface ExperimentRunResult {
  runId: string;
  experimentId: string;
  startedAt: string;
  completedAt: string;
  configHash: string;
  resultHash: string;
  reportArtifactId: string | null;
  status: "completed" | "failed" | "unreproducible";
  summary: string;
  warnings: string[];
  report: PerformanceReport | null;
}

export function createRunConfigHash(config: ExperimentRunConfig): string {
  return createHash("sha256").update(JSON.stringify(config)).digest("hex");
}

function createDatasetFingerprint(rows: OHLCVBar[] | undefined): string {
  return createHash("sha256").update(JSON.stringify(rows ?? [])).digest("hex");
}

function createResultHash(report: PerformanceReport | null, datasetFingerprint: string): string {
  return createHash("sha256")
    .update(JSON.stringify({
      datasetFingerprint,
      report: report ? {
        strategyId: report.strategyId,
        params: report.params,
        netPnLAfterAllCosts: Number(report.netPnLAfterAllCosts.toFixed(8)),
        tradeCount: report.tradeCount,
        verdict: report.verdict,
        reasons: report.reasons
      } : null
    }))
    .digest("hex");
}

export function runRegisteredExperiment(input: {
  config: ExperimentRunConfig;
  experiment: ExperimentRecord;
  datasets: Record<string, OHLCVBar[]>;
  options?: Partial<BacktestOptions>;
}): ExperimentRunResult {
  const startedAt = new Date().toISOString();
  const rows = input.datasets[input.config.datasetIds[0] ?? ""];
  const warnings: string[] = [];
  let report: PerformanceReport | null = null;
  if (!rows) warnings.push("dataset_missing_for_run");
  else {
    report = runBacktestFromOhlcv(rows, {
      ...input.options,
      strategyId: (input.options?.strategyId ?? "trend_momentum"),
      strategyParams: input.config.parameterSet
    });
  }
  const resultHash = createResultHash(report, createDatasetFingerprint(rows));
  return {
    runId: `run_${createRunConfigHash(input.config).slice(0, 12)}_${resultHash.slice(0, 8)}`,
    experimentId: input.config.experimentId,
    startedAt,
    completedAt: new Date().toISOString(),
    configHash: createRunConfigHash(input.config),
    resultHash,
    reportArtifactId: null,
    status: warnings.length > 0 ? "failed" : "completed",
    summary: report ? `${report.strategyId}:${report.verdict}:${report.netPnLAfterAllCosts.toFixed(6)}` : "no_report",
    warnings,
    report
  };
}

export function rerunExperimentById(input: {
  experimentId: string;
  config: ExperimentRunConfig;
  datasets: Record<string, OHLCVBar[]>;
  registryPath?: string;
}): ExperimentRunResult {
  const experiment = getExperimentById(input.experimentId, input.registryPath);
  if (!experiment) {
    return {
      runId: `run_missing_${input.experimentId}`,
      experimentId: input.experimentId,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      configHash: createRunConfigHash(input.config),
      resultHash: createHash("sha256").update("missing_experiment").digest("hex"),
      reportArtifactId: null,
      status: "failed",
      summary: "missing_experiment_record",
      warnings: ["missing_experiment_record"],
      report: null
    };
  }
  return runRegisteredExperiment({ config: input.config, experiment, datasets: input.datasets });
}

export function compareRunResults(left: ExperimentRunResult, right: ExperimentRunResult): { sameConfig: boolean; sameResult: boolean; deltaNetPnL: number } {
  const leftNet = left.report?.netPnLAfterAllCosts ?? 0;
  const rightNet = right.report?.netPnLAfterAllCosts ?? 0;
  return {
    sameConfig: left.configHash === right.configHash,
    sameResult: left.resultHash === right.resultHash,
    deltaNetPnL: Math.abs(leftNet - rightNet)
  };
}

export function assertReproducibleWithinTolerance(left: ExperimentRunResult, right: ExperimentRunResult, tolerance = 1e-8): void {
  const comparison = compareRunResults(left, right);
  if (!comparison.sameConfig || comparison.deltaNetPnL > tolerance) {
    throw new Error("unreproducible: run results differ beyond tolerance");
  }
}
