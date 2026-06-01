import test from "node:test";
import assert from "node:assert/strict";
import { calculateStrategyRobustnessScore } from "../src/lib/strategyRobustnessScore.ts";
import { validateSafetyBoundary } from "../src/lib/safety.ts";
import { auditCrossDatasetStability } from "../src/lib/crossDatasetStability.ts";
import { auditCrossRegimePerformance } from "../src/lib/crossRegimeAudit.ts";
import { auditMultiTimeframeConsistency } from "../src/lib/multiTimeframeConsistency.ts";

test("strategy robustness needs real offline data", () => {
  const score = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 0, syntheticOnly: false, safety: validateSafetyBoundary() });
  assert.equal(score.verdict, "needs_more_data");
});

test("strategy robustness caps synthetic only at research", () => {
  const score = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 2, syntheticOnly: true, safety: validateSafetyBoundary(), reproducible: true });
  assert.equal(score.verdict, "research_only");
});

test("strategy robustness rejects rebate dependency", () => {
  const score = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 3, syntheticOnly: false, rebateDependencyHigh: true, safety: validateSafetyBoundary() });
  assert.equal(score.verdict, "reject");
});

test("strategy robustness rejects blocked safety", () => {
  const safe = validateSafetyBoundary();
  const score = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 3, syntheticOnly: false, safety: { ...safe, blocked: true, status: "SYSTEM BLOCKED", message: "SAFETY BOUNDARY VIOLATION", violations: ["test"] } });
  assert.equal(score.verdict, "reject");
  assert.equal(score.safetyScore, 0);
});

test("strategy robustness can reach paper candidate for strong evidence", () => {
  const crossDataset = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [
    { datasetId: "a", symbol: "BTCUSDT", timeframe: "5m", netReturnAfterCost: 0.03, maxDrawdown: 0.05, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" },
    { datasetId: "b", symbol: "ETHUSDT", timeframe: "15m", netReturnAfterCost: 0.025, maxDrawdown: 0.06, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" }
  ] });
  const crossRegime = auditCrossRegimePerformance({ strategyName: "s", performances: [
    { regime: "trend_up", tradeCount: 30, netReturnAfterCost: 0.03, maxDrawdown: 0.05, winRate: 0.55, expectancy: 0.01, tcaVerdict: "pass" },
    { regime: "range", tradeCount: 20, netReturnAfterCost: 0.02, maxDrawdown: 0.04, winRate: 0.52, expectancy: 0.003, tcaVerdict: "pass" },
    { regime: "trend_down", tradeCount: 20, netReturnAfterCost: 0.01, maxDrawdown: 0.04, winRate: 0.5, expectancy: 0.002, tcaVerdict: "pass" }
  ] });
  const multiTimeframe = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "BTCUSDT", results: [
    { timeframe: "5m", netReturnAfterCost: 0.02, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" },
    { timeframe: "15m", netReturnAfterCost: 0.015, maxDrawdown: 0.04, tradeCount: 20, verdict: "pass" }
  ] });
  const score = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 4, syntheticOnly: false, crossDataset, crossRegime, multiTimeframe, costFragile: false, rebateDependencyHigh: false, maxDrawdown: 0.1, reproducible: true, safety: validateSafetyBoundary() });
  assert.ok(["paper_candidate", "manual_review_candidate"].includes(score.verdict));
});
