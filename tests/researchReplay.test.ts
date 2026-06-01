import test from "node:test";
import assert from "node:assert/strict";
import { buildResearchReplayViewModel, summarizeResearchAuditStatus } from "../src/lib/researchReplay.ts";
import type { ArtifactManifestIndex } from "../src/lib/artifactManifest.ts";
import type { DatasetManifest } from "../src/lib/datasetManifest.ts";
import type { ExperimentRecord } from "../src/lib/experimentRegistry.ts";
import type { PromotionDecision } from "../src/lib/promotionGate.ts";
import type { ExperimentRunResult } from "../src/lib/reproducibleRunner.ts";
import type { StrategyVersion } from "../src/lib/strategyVersionRegistry.ts";

const experiment: ExperimentRecord = {
  experimentId: "exp_1",
  createdAt: new Date(0).toISOString(),
  researcher: "codex",
  strategyName: "Trend",
  strategyVersion: "trend@1",
  datasetIds: ["dataset_1"],
  timeframes: ["5m"],
  parameterSetHash: "hash",
  parameterSetSummary: "{}",
  testedParameterCount: 1,
  randomSeed: 42,
  validationMethod: "walk_forward",
  walkForwardConfig: {},
  permutationConfig: {},
  costModelConfig: {},
  resultSummary: "summary",
  verdict: "warning",
  artifactPaths: [],
  notes: []
};

const dataset: DatasetManifest = {
  datasetId: "dataset_1",
  filename: "sample.csv",
  sha256: "sha",
  rowCount: 300,
  symbol: "SYNTH",
  timeframe: "5m",
  sourceLabel: "synthetic_fixture",
  sourceType: "synthetic",
  exchangeLabel: "none",
  createdAt: new Date(0).toISOString(),
  importedAt: new Date(0).toISOString(),
  startTime: 1,
  endTime: 2,
  schemaType: "generic_ohlcv",
  dataQualityScore: 100,
  regimeCoverageSummary: "trend_up",
  provenanceStatus: "valid",
  promotionCap: "L3_WALK_FORWARD_PASS",
  warnings: ["synthetic_cap"]
};

const strategyVersion: StrategyVersion = {
  strategyId: "trend",
  strategyName: "Trend",
  version: "trend@1",
  createdAt: new Date(0).toISOString(),
  logicHash: "logic",
  parameterSchemaHash: "schema",
  description: "research",
  allowedRegimes: ["trend_up"],
  blockedRegimes: ["panic"],
  riskRules: [],
  changeLog: [],
  status: "research"
};

const failedRun: ExperimentRunResult = {
  runId: "run_1",
  experimentId: "exp_1",
  startedAt: new Date(0).toISOString(),
  completedAt: new Date(0).toISOString(),
  configHash: "config",
  resultHash: "result",
  reportArtifactId: null,
  status: "unreproducible",
  summary: "changed",
  warnings: ["unreproducible"],
  report: null
};

const artifactIndex: ArtifactManifestIndex = {
  artifacts: [
    {
      artifactId: "artifact_1",
      type: "strategy_report",
      path: "/tmp/missing.md",
      sha256: "sha",
      createdAt: new Date(0).toISOString(),
      linkedExperimentId: "exp_1",
      linkedRunId: "run_1",
      linkedStrategyVersionId: "trend@1",
      linkedDatasetIds: ["dataset_1"],
      summary: "missing",
      integrityVerified: false
    }
  ],
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  totalCount: 1,
  byType: { strategy_report: 1 },
  byExperiment: { exp_1: 1 },
  byStrategyVersion: { "trend@1": 1 },
  integrityStatus: "missing_artifacts"
};

const decision: PromotionDecision = {
  requestedLevel: "L5_PAPER_CANDIDATE",
  grantedLevel: "L3_WALK_FORWARD_PASS",
  capReason: "synthetic_dataset_cap",
  blockingReasons: ["synthetic_dataset_cap"],
  missingRequirements: [],
  nextRequiredActions: [],
  uiReadiness: "incomplete",
  warnings: ["frontend_unverified_warning"],
  liveAllowed: false
};

test("research replay view model collects audit inputs", () => {
  const view = buildResearchReplayViewModel({
    experiments: [experiment],
    runs: [failedRun],
    datasets: [dataset],
    strategyVersions: [strategyVersion],
    artifactIndex,
    promotionDecisions: [decision]
  });
  assert.equal(view.experiments.length, 1);
  assert.equal(view.failedReproducibilityChecks.length, 1);
  assert.deepEqual(view.missingArtifacts, ["/tmp/missing.md"]);
});

test("research audit summary flags warning status", () => {
  const view = buildResearchReplayViewModel({
    experiments: [experiment],
    runs: [failedRun],
    datasets: [dataset],
    strategyVersions: [strategyVersion],
    artifactIndex,
    promotionDecisions: [decision]
  });
  const summary = summarizeResearchAuditStatus(view);
  assert.equal(summary.experimentCount, 1);
  assert.equal(summary.artifactCount, 1);
  assert.equal(summary.status, "warning");
  assert.ok(summary.warningCount >= 3);
});

test("clean research audit summary stays clean", () => {
  const view = buildResearchReplayViewModel({
    experiments: [experiment],
    runs: [{ ...failedRun, status: "completed", warnings: [] }],
    datasets: [{ ...dataset, warnings: [] }],
    strategyVersions: [strategyVersion],
    artifactIndex: { ...artifactIndex, artifacts: [{ ...artifactIndex.artifacts[0]!, integrityVerified: true }], integrityStatus: "verified" },
    promotionDecisions: [{ ...decision, blockingReasons: [] }]
  });
  assert.equal(summarizeResearchAuditStatus(view).status, "clean");
});
