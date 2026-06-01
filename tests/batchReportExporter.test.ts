import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { exportBatchJudgmentMarkdown, exportDatasetManifestMarkdown, exportExperimentSummaryMarkdown, exportPromotionSummaryMarkdown, exportTcaSummaryMarkdown, writeExportedMarkdownReports } from "../src/lib/batchReportExporter.ts";
import type { BatchJudgmentReport } from "../src/lib/batchJudge.ts";
import type { DatasetManifest } from "../src/lib/datasetManifest.ts";
import type { ExperimentRecord } from "../src/lib/experimentRegistry.ts";
import type { PromotionDecision } from "../src/lib/promotionGate.ts";
import type { TCAReport } from "../src/lib/tca.ts";

test("experiment summary export includes links and safety status", () => {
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
  const report = exportExperimentSummaryMarkdown([experiment]);
  assert.match(report.markdown, /safetyStatus: SYSTEM SAFE/);
  assert.match(report.markdown, /linkedDatasetIds: dataset_1/);
  assert.deepEqual(report.linkedExperimentIds, ["exp_1"]);
});

test("batch report export sanitizes prohibited recommendation words", () => {
  const report: BatchJudgmentReport = {
    datasetCount: 1,
    strategyCount: 1,
    parameterSetCount: 1,
    passedCount: 0,
    rejectedCount: 1,
    needsMoreDataCount: 0,
    observeOnlyCount: 0,
    paperSimulationCount: 0,
    topCandidates: [],
    rejectedReasonsSummary: { "BUY": 1 },
    overfitWarnings: [],
    rebateDependencyWarnings: []
  };
  const markdown = exportBatchJudgmentMarkdown(report).markdown;
  assert.doesNotMatch(markdown, /\bBUY\b|\bSELL\b|\bGO LIVE\b|\bAUTO TRADE\b/);
});

test("dataset manifest export includes synthetic labels and promotion caps", () => {
  const manifest: DatasetManifest = {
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
    warnings: []
  };
  const report = exportDatasetManifestMarkdown([manifest]);
  assert.match(report.markdown, /dataset_1: synthetic valid cap=L3_WALK_FORWARD_PASS/);
});

test("promotion and TCA summary exports include verdict fields", () => {
  const decision: PromotionDecision = {
    requestedLevel: "L5_PAPER_CANDIDATE",
    grantedLevel: "L3_WALK_FORWARD_PASS",
    capReason: "synthetic_dataset_cap",
    blockingReasons: [],
    missingRequirements: [],
    nextRequiredActions: [],
    uiReadiness: "incomplete",
    warnings: ["frontend_unverified_warning"],
    liveAllowed: false
  };
  const tca: TCAReport = {
    grossPnL: 100,
    feePaid: 10,
    rebateReceived: 6,
    effectiveFee: 4,
    spreadCost: 1,
    slippageCost: 2,
    fundingCost: 0,
    latencyPenaltyEstimate: 0,
    totalCost: 7,
    netPnLAfterTotalCost: 93,
    costAsPctOfGrossPnL: 0.07,
    costAsPctOfNotional: 0.001,
    breakEvenCost: 100,
    costFragility: "robust",
    verdict: "pass",
    warnings: []
  };
  assert.match(exportPromotionSummaryMarkdown([decision]).markdown, /cap=synthetic_dataset_cap/);
  assert.match(exportTcaSummaryMarkdown([tca]).markdown, /verdict=pass/);
});

test("batch report exporter writes markdown files to local export directory", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-exports-"));
  const paths = writeExportedMarkdownReports([exportExperimentSummaryMarkdown([])], dir);
  assert.equal(paths.length, 1);
  assert.equal(existsSync(paths[0]!), true);
  assert.match(readFileSync(paths[0]!, "utf8"), /Experiment Summary/);
});
