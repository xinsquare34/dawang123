import type { ArtifactManifestIndex } from "./artifactManifest.ts";
import type { DatasetManifest } from "./datasetManifest.ts";
import type { ExperimentRecord } from "./experimentRegistry.ts";
import type { PromotionDecision } from "./promotionGate.ts";
import type { ExperimentRunResult } from "./reproducibleRunner.ts";
import type { StrategyVersion } from "./strategyVersionRegistry.ts";

export interface ResearchReplayViewModel {
  experiments: ExperimentRecord[];
  runs: ExperimentRunResult[];
  datasets: DatasetManifest[];
  strategyVersions: StrategyVersion[];
  artifacts: ArtifactManifestIndex["artifacts"];
  promotionDecisions: PromotionDecision[];
  failedReproducibilityChecks: ExperimentRunResult[];
  missingArtifacts: string[];
  recentWarnings: string[];
}

export interface ResearchAuditStatusSummary {
  experimentCount: number;
  runCount: number;
  datasetCount: number;
  artifactCount: number;
  warningCount: number;
  status: "clean" | "warning";
}

export function buildResearchReplayViewModel(input: {
  experiments: ExperimentRecord[];
  runs: ExperimentRunResult[];
  datasets: DatasetManifest[];
  strategyVersions: StrategyVersion[];
  artifactIndex: ArtifactManifestIndex;
  promotionDecisions: PromotionDecision[];
}): ResearchReplayViewModel {
  const failedReproducibilityChecks = input.runs.filter((run) => run.status === "unreproducible" || run.warnings.includes("unreproducible"));
  const missingArtifacts = input.artifactIndex.artifacts.filter((artifact) => !artifact.integrityVerified).map((artifact) => artifact.path);
  const recentWarnings = [
    ...input.runs.flatMap((run) => run.warnings),
    ...input.datasets.flatMap((dataset) => dataset.warnings),
    ...input.promotionDecisions.flatMap((decision) => decision.blockingReasons)
  ].slice(-20);
  return {
    experiments: input.experiments,
    runs: input.runs,
    datasets: input.datasets,
    strategyVersions: input.strategyVersions,
    artifacts: input.artifactIndex.artifacts,
    promotionDecisions: input.promotionDecisions,
    failedReproducibilityChecks,
    missingArtifacts,
    recentWarnings
  };
}

export function summarizeResearchAuditStatus(view: ResearchReplayViewModel): ResearchAuditStatusSummary {
  const warningCount = view.failedReproducibilityChecks.length + view.missingArtifacts.length + view.recentWarnings.length;
  return {
    experimentCount: view.experiments.length,
    runCount: view.runs.length,
    datasetCount: view.datasets.length,
    artifactCount: view.artifacts.length,
    warningCount,
    status: warningCount > 0 ? "warning" : "clean"
  };
}
