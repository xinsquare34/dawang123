import test from "node:test";
import assert from "node:assert/strict";
import { auditCrossDatasetStability } from "../src/lib/crossDatasetStability.ts";

test("cross dataset stability needs multiple datasets", () => {
  const report = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [] });
  assert.equal(report.verdict, "needs_more_data");
});

test("cross dataset stability passes diversified positive results", () => {
  const report = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [
    { datasetId: "a", symbol: "BTCUSDT", timeframe: "5m", netReturnAfterCost: 0.03, maxDrawdown: 0.05, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" },
    { datasetId: "b", symbol: "ETHUSDT", timeframe: "15m", netReturnAfterCost: 0.025, maxDrawdown: 0.06, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" }
  ] });
  assert.equal(report.verdict, "pass");
  assert.ok(report.stabilityScore > 70);
});

test("cross dataset stability rejects majority negative after cost", () => {
  const report = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [
    { datasetId: "a", symbol: "BTCUSDT", timeframe: "5m", netReturnAfterCost: -0.01, maxDrawdown: 0.05, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "warning" },
    { datasetId: "b", symbol: "ETHUSDT", timeframe: "15m", netReturnAfterCost: -0.02, maxDrawdown: 0.06, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "warning" }
  ] });
  assert.equal(report.verdict, "reject");
});

test("cross dataset stability flags rebate dependency", () => {
  const report = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [
    { datasetId: "a", symbol: "BTCUSDT", timeframe: "5m", netReturnAfterCost: 0.03, maxDrawdown: 0.05, tcaFragility: "robust", rebateDependencyScore: 0.7, verdict: "pass" },
    { datasetId: "b", symbol: "ETHUSDT", timeframe: "15m", netReturnAfterCost: 0.02, maxDrawdown: 0.06, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" }
  ] });
  assert.equal(report.verdict, "reject");
  assert.ok(report.reasons.includes("rebate_dependency_observed"));
});
