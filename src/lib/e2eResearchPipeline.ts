import { join } from "node:path";
import { buildArtifactManifestIndex } from "./artifactManifest.ts";
import { saveMarkdownReport } from "./artifactStore.ts";
import { createDatasetManifest } from "./datasetManifest.ts";
import { loadDatasetBars } from "./datasetRegistry.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import { createExperiment } from "./experimentRegistry.ts";
import { runFirstRealDatasetTrial } from "./firstRealDatasetTrial.ts";
import { evaluatePortfolioRisk } from "./portfolioRisk.ts";
import { evaluatePromotionDecision } from "./promotionGate.ts";
import { runRegisteredExperiment, type ExperimentRunConfig } from "./reproducibleRunner.ts";
import { validateSafetyBoundary } from "./safety.ts";
import { computeParameterSchemaHash, computeStrategyLogicHash, registerStrategyVersion } from "./strategyVersionRegistry.ts";
import { generateTCAReport } from "./tca.ts";
import type { BacktestOptions } from "./types.ts";

export interface E2EResearchPipelineInput {
  datasetMode: "synthetic" | "user_offline";
  datasetPath: string;
  metadataPath?: string;
  strategyName: string;
  strategyVersionId: string;
  parameterSet: Record<string, number>;
  costScenario: string;
  runLabel: string;
  outputDir?: string;
}

export interface E2EResearchPipelineOutput {
  pipelineId: string;
  datasetManifestId: string;
  experimentId: string;
  runId: string;
  reportArtifactId: string;
  promotionLevel: string;
  verdict: "pass" | "needs_more_data" | "warning" | "blocked";
  warnings: string[];
  paths: Record<string, string>;
}

function versionPart(strategyVersionId: string): string {
  return strategyVersionId.includes("@") ? strategyVersionId.split("@").at(-1) ?? strategyVersionId : strategyVersionId;
}

export function runSyntheticPipeline(input: E2EResearchPipelineInput): E2EResearchPipelineOutput {
  const outputDir = input.outputDir ?? "data/research";
  const safety = validateSafetyBoundary();
  const rows = loadDatasetBars(input.datasetPath);
  const quality = validateOHLCVData(rows);
  const datasetManifest = createDatasetManifest({
    datasetId: `synthetic_${input.datasetPath}`,
    filename: `${input.datasetPath}.csv`,
    rows,
    symbol: rows[0]?.symbol ?? "SYNTH",
    timeframe: rows[0]?.timeframe ?? "5m",
    sourceLabel: "synthetic_fixture",
    sourceType: "synthetic",
    exchangeLabel: "none",
    schemaType: "generic_ohlcv",
    dataQualityReport: quality,
    regimeCoverageSummary: "synthetic_fixture",
    manifestPath: join(outputDir, "datasets.json")
  });
  const strategyVersion = registerStrategyVersion({
    strategyId: input.strategyVersionId,
    strategyName: input.strategyName,
    version: versionPart(input.strategyVersionId),
    logicHash: computeStrategyLogicHash(`${input.strategyName}:${input.strategyVersionId}:synthetic_pipeline`),
    parameterSchemaHash: computeParameterSchemaHash(Object.keys(input.parameterSet).sort()),
    description: "Synthetic Phase 5 pipeline strategy binding",
    allowedRegimes: ["trend_up", "trend_down", "range"],
    blockedRegimes: ["panic", "low_liquidity"],
    riskRules: ["synthetic cap applies", "no real execution"],
    changeLog: ["registered for synthetic e2e pipeline"],
    status: "research",
    registryPath: join(outputDir, "strategy_versions.json")
  });
  const experiment = createExperiment({
    researcher: "codex",
    strategyName: input.strategyName,
    strategyVersion: input.strategyVersionId,
    datasetIds: [datasetManifest.datasetId],
    timeframes: [datasetManifest.timeframe],
    parameterSet: input.parameterSet,
    testedParameterCount: 1,
    randomSeed: 42,
    validationMethod: "synthetic_e2e",
    walkForwardConfig: { mode: "synthetic" },
    permutationConfig: { iterations: 500 },
    costModelConfig: { scenario: input.costScenario },
    notes: ["synthetic pipeline remains capped"],
    registryPath: join(outputDir, "experiments.json")
  });
  const options: Partial<BacktestOptions> = { strategyId: "trend_momentum", strategyParams: input.parameterSet, dataSource: "real_ohlcv" };
  const runConfig: ExperimentRunConfig = {
    experimentId: experiment.experimentId,
    strategyVersionId: input.strategyVersionId,
    datasetIds: [datasetManifest.datasetId],
    parameterSet: input.parameterSet,
    randomSeed: 42,
    costScenario: input.costScenario,
    validationConfig: { mode: "synthetic" },
    permutationConfig: { iterations: 500 },
    walkForwardConfig: { mode: "synthetic" },
    promotionGateConfig: { requestedLevel: "L5_PAPER_CANDIDATE" }
  };
  const run = runRegisteredExperiment({ config: runConfig, experiment, datasets: { [datasetManifest.datasetId]: rows }, options });
  const report = run.report!;
  const tca = generateTCAReport({ report });
  const decision = evaluatePromotionDecision({
    dataQuality: quality,
    strategyVersion,
    experiment,
    backtest: report,
    walkForwardVerdict: "continue_validation",
    tca,
    portfolioRisk: evaluatePortfolioRisk({ report }),
    liveReadiness: {
      score: 0,
      grade: "forbidden",
      components: {},
      reasons: ["synthetic pipeline only"],
      canExecuteLive: false
    },
    safety,
    syntheticOnly: true,
    datasetManifests: [datasetManifest],
    artifactReportPresent: true,
    safetyScanStatus: "PASS",
    frontendBuildVerified: false,
    requestedLevel: "L5_PAPER_CANDIDATE"
  });
  const markdown = [
    "# Synthetic E2E Research Pipeline",
    "",
    `- pipelineId: ${input.runLabel}`,
    `- datasetManifestId: ${datasetManifest.datasetId}`,
    `- experimentId: ${experiment.experimentId}`,
    `- runId: ${run.runId}`,
    `- promotionLevel: ${decision.grantedLevel}`,
    "- noRealExecution: true"
  ].join("\n");
  const artifact = saveMarkdownReport({
    markdown,
    filename: `${input.runLabel}_synthetic_pipeline.md`,
    linkedExperimentId: experiment.experimentId,
    linkedStrategyVersion: input.strategyVersionId,
    root: outputDir,
    summary: "Synthetic E2E pipeline report"
  });
  buildArtifactManifestIndex({ records: [artifact], manifestPath: join(outputDir, "artifacts_manifest.json") });
  return {
    pipelineId: input.runLabel,
    datasetManifestId: datasetManifest.datasetId,
    experimentId: experiment.experimentId,
    runId: run.runId,
    reportArtifactId: artifact.artifactId,
    promotionLevel: decision.grantedLevel,
    verdict: safety.blocked ? "blocked" : "pass",
    warnings: decision.warnings,
    paths: {
      report: artifact.path,
      artifactManifest: join(outputDir, "artifacts_manifest.json")
    }
  };
}

export function runUserOfflinePipeline(input: E2EResearchPipelineInput): E2EResearchPipelineOutput {
  const result = runFirstRealDatasetTrial({
    csvPath: input.datasetPath,
    metadataPath: input.metadataPath ?? "",
    strategyVersionId: input.strategyVersionId,
    strategyName: input.strategyName,
    parameterSet: input.parameterSet,
    costScenario: input.costScenario,
    validationConfig: { trainWindow: 120, testWindow: 40, stepSize: 40 },
    outputDir: input.outputDir ?? "data/research"
  });
  return {
    pipelineId: input.runLabel,
    datasetManifestId: result.datasetManifest.datasetId,
    experimentId: result.experimentRecord.experimentId,
    runId: result.runResult.runId,
    reportArtifactId: result.artifactRecords.at(-1)?.artifactId ?? "missing",
    promotionLevel: result.promotionDecision.grantedLevel,
    verdict: result.verdict,
    warnings: result.warnings,
    paths: {
      markdown: result.finalMarkdownReportPath,
      json: result.finalJsonReportPath
    }
  };
}

export function validatePipelineOutput(output: E2EResearchPipelineOutput): boolean {
  return Boolean(output.pipelineId && output.datasetManifestId && output.experimentId && output.runId && output.reportArtifactId && output.paths);
}

export function summarizePipelineResult(output: E2EResearchPipelineOutput): string {
  return `${output.pipelineId}:${output.verdict}:${output.promotionLevel}:${output.runId}`;
}
