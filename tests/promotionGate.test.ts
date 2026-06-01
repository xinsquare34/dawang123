import test from "node:test";
import assert from "node:assert/strict";
import { runBacktestFromOhlcv } from "../src/lib/backtest.ts";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { validateOHLCVData } from "../src/lib/dataQuality.ts";
import { evaluatePortfolioRisk } from "../src/lib/portfolioRisk.ts";
import { createDatasetManifest } from "../src/lib/datasetManifest.ts";
import { evaluatePromotionDecision, evaluatePromotionGate } from "../src/lib/promotionGate.ts";
import { SAFE_RESEARCH_BOUNDARY, validateSafetyBoundary } from "../src/lib/safety.ts";
import { computeParameterSchemaHash, computeStrategyLogicHash } from "../src/lib/strategyVersionRegistry.ts";
import { generateTCAReport } from "../src/lib/tca.ts";
import { calculateLiveReadinessScore } from "../src/lib/liveReadiness.ts";
import { runPermutationTest } from "../src/lib/permutation.ts";

function gateInput() {
  const rows = loadDatasetBars("trend_up_5m");
  const backtest = runBacktestFromOhlcv(rows, { strategyId: "trend_momentum" });
  const strategyVersion = { strategyId: "trend", strategyName: "Trend", version: "v1", createdAt: new Date(0).toISOString(), logicHash: computeStrategyLogicHash("logic"), parameterSchemaHash: computeParameterSchemaHash({}), description: "research", allowedRegimes: ["trend_up"], blockedRegimes: ["panic"], riskRules: [], changeLog: [], status: "research" as const };
  const experiment = { experimentId: "exp", createdAt: new Date(0).toISOString(), researcher: "codex" as const, strategyName: "Trend", strategyVersion: "v1", datasetIds: ["d"], timeframes: ["5m"], parameterSetHash: "h", parameterSetSummary: "{}", testedParameterCount: 1, randomSeed: 42, validationMethod: "wf", walkForwardConfig: {}, permutationConfig: {}, costModelConfig: {}, resultSummary: "", verdict: "warning" as const, artifactPaths: [], notes: [] };
  const permutation = runPermutationTest({ returns: [0.01, -0.002, 0.003, -0.001], iterations: 500 });
  return {
    dataQuality: validateOHLCVData(rows),
    strategyVersion,
    experiment,
    backtest,
    walkForwardVerdict: "continue_validation" as const,
    tca: generateTCAReport({ report: backtest }),
    portfolioRisk: evaluatePortfolioRisk({ report: backtest }),
    liveReadiness: calculateLiveReadinessScore({ dataQuality: validateOHLCVData(rows), backtest, outOfSampleScore: 0.5, permutation, paperReplayStability: 0.5, humanReviewComplete: false }),
    safety: validateSafetyBoundary(),
    syntheticOnly: true
  };
}

function promotionReadyInput() {
  const input = gateInput();
  return {
    ...input,
    backtest: {
      ...input.backtest,
      netReturnAfterFunding: 0.05,
      maxDrawdown: 0.05,
      tradeCount: 60,
      rebateDependencyScore: 0.1
    },
    tca: {
      ...input.tca,
      verdict: "pass" as const,
      costFragility: "robust" as const
    },
    portfolioRisk: {
      ...input.portfolioRisk,
      riskVerdict: "pass" as const,
      exposureBreachCount: 0,
      drawdownBreachCount: 0,
      hedgeFailureCount: 0,
      breachReasons: []
    },
    syntheticOnly: false
  };
}

test("promotion gate blocks safety violations", () => {
  const result = evaluatePromotionGate({ ...gateInput(), safety: validateSafetyBoundary({ ...SAFE_RESEARCH_BOUNDARY, canSubmitOrderNow: true }) });
  assert.equal(result.level, "L0_REJECTED");
  assert.equal(result.liveAllowed, false);
});

test("promotion gate caps missing experiment at research only", () => {
  const result = evaluatePromotionGate({ ...gateInput(), experiment: null });
  assert.equal(result.level, "L1_RESEARCH_ONLY");
  assert.ok(result.reasons.includes("missing_experiment_record"));
});

test("promotion gate does not allow live and caps synthetic-only data", () => {
  const result = evaluatePromotionGate(gateInput());
  assert.equal(result.liveAllowed, false);
  assert.notEqual(result.level, "L5_PAPER_CANDIDATE");
});

test("promotion decision caps synthetic dataset at L3", () => {
  const input = promotionReadyInput();
  const manifest = createDatasetManifest({
    datasetId: "synthetic_trend",
    filename: "sample_trend_up_5m.csv",
    rows: loadDatasetBars("trend_up_5m"),
    symbol: "SYNTH",
    timeframe: "5m",
    sourceLabel: "synthetic_fixture",
    sourceType: "synthetic",
    schemaType: "generic_ohlcv",
    dataQualityReport: input.dataQuality,
    persist: false
  });
  const decision = evaluatePromotionDecision({ ...input, requestedLevel: "L5_PAPER_CANDIDATE", datasetManifests: [manifest], artifactReportPresent: true, safetyScanStatus: "PASS", frontendBuildVerified: false });
  assert.equal(decision.grantedLevel, "L3_WALK_FORWARD_PASS");
  assert.equal(decision.capReason, "synthetic_dataset_cap");
  assert.equal(decision.uiReadiness, "incomplete");
  assert.equal(decision.liveAllowed, false);
});

test("promotion decision caps weak user offline provenance at L3", () => {
  const input = promotionReadyInput();
  const manifest = createDatasetManifest({
    datasetId: "offline_weak",
    filename: "offline.csv",
    rows: loadDatasetBars("trend_up_5m"),
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceLabel: "manual_file",
    sourceType: "user_offline",
    exchangeLabel: "unknown",
    schemaType: "generic_ohlcv",
    dataQualityReport: input.dataQuality,
    hasOutOfSample: true,
    costStressPassed: true,
    persist: false
  });
  const decision = evaluatePromotionDecision({ ...input, requestedLevel: "L5_PAPER_CANDIDATE", syntheticOnly: false, datasetManifests: [manifest], artifactReportPresent: true, safetyScanStatus: "PASS", frontendBuildVerified: true });
  assert.equal(decision.grantedLevel, "L3_WALK_FORWARD_PASS");
  assert.equal(decision.capReason, "weak_provenance_cap");
  assert.equal(decision.uiReadiness, "verified");
});

test("promotion decision caps missing artifact report at L2", () => {
  const input = promotionReadyInput();
  const decision = evaluatePromotionDecision({ ...input, requestedLevel: "L5_PAPER_CANDIDATE", syntheticOnly: false, datasetManifests: [], artifactReportPresent: false, safetyScanStatus: "PASS", frontendBuildVerified: true });
  assert.equal(decision.grantedLevel, "L2_BACKTEST_PASS");
  assert.ok(decision.missingRequirements.includes("ArtifactReport"));
});

test("promotion decision rejects failed safety scan", () => {
  const decision = evaluatePromotionDecision({ ...gateInput(), requestedLevel: "L5_PAPER_CANDIDATE", artifactReportPresent: true, safetyScanStatus: "WARNING" });
  assert.equal(decision.grantedLevel, "L0_REJECTED");
  assert.equal(decision.capReason, "safety_scan_not_pass");
});

test("frontend build verification does not alter research promotion level", () => {
  const input = gateInput();
  const common = { ...input, requestedLevel: "L3_WALK_FORWARD_PASS" as const, datasetManifests: [], artifactReportPresent: true, safetyScanStatus: "PASS" as const };
  const unverified = evaluatePromotionDecision({ ...common, frontendBuildVerified: false });
  const verified = evaluatePromotionDecision({ ...common, frontendBuildVerified: true });
  assert.equal(unverified.grantedLevel, verified.grantedLevel);
  assert.equal(unverified.uiReadiness, "incomplete");
  assert.ok(unverified.warnings.includes("frontend_unverified_warning"));
  assert.equal(verified.uiReadiness, "verified");
});

test("promotion decision caps user offline missing metadata at L2", () => {
  const input = promotionReadyInput();
  const manifest = createDatasetManifest({
    datasetId: "offline_missing_meta",
    filename: "offline.csv",
    rows: loadDatasetBars("trend_up_5m"),
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceLabel: "unknown",
    sourceType: "user_offline",
    exchangeLabel: "unknown",
    schemaType: "generic_ohlcv",
    dataQualityReport: input.dataQuality,
    persist: false
  });
  const decision = evaluatePromotionDecision({ ...input, requestedLevel: "L5_PAPER_CANDIDATE", syntheticOnly: false, datasetManifests: [manifest], artifactReportPresent: true, safetyScanStatus: "PASS", frontendBuildVerified: true });
  assert.equal(decision.grantedLevel, "L2_BACKTEST_PASS");
  assert.equal(decision.capReason, "weak_provenance_cap");
});

test("promotion decision caps insufficient user offline history at L3", () => {
  const input = promotionReadyInput();
  const manifest = createDatasetManifest({
    datasetId: "offline_short",
    filename: "offline.csv",
    rows: loadDatasetBars("trend_up_5m"),
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceLabel: "manual_file",
    sourceType: "user_offline",
    exchangeLabel: "user_exchange",
    schemaType: "generic_ohlcv",
    dataQualityReport: input.dataQuality,
    insufficientHistory: true,
    warnings: ["insufficient_history"],
    persist: false
  });
  const decision = evaluatePromotionDecision({ ...input, requestedLevel: "L5_PAPER_CANDIDATE", syntheticOnly: false, datasetManifests: [manifest], artifactReportPresent: true, safetyScanStatus: "PASS", frontendBuildVerified: true });
  assert.equal(decision.grantedLevel, "L3_WALK_FORWARD_PASS");
  assert.equal(decision.capReason, "insufficient_history_cap");
});

test("promotion decision caps valid user offline without OOS at L4", () => {
  const input = promotionReadyInput();
  const manifest = createDatasetManifest({
    datasetId: "offline_valid_no_oos",
    filename: "offline.csv",
    rows: loadDatasetBars("trend_up_5m"),
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceLabel: "manual_file",
    sourceType: "user_offline",
    exchangeLabel: "user_exchange",
    schemaType: "generic_ohlcv",
    dataQualityReport: input.dataQuality,
    persist: false
  });
  const decision = evaluatePromotionDecision({ ...input, requestedLevel: "L5_PAPER_CANDIDATE", syntheticOnly: false, datasetManifests: [manifest], artifactReportPresent: true, safetyScanStatus: "PASS", frontendBuildVerified: true });
  assert.equal(decision.grantedLevel, "L4_COST_STRESS_PASS");
  assert.equal(decision.capReason, "no_oos_cap");
});
