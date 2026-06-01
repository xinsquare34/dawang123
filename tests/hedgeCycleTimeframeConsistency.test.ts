import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildHedgeCycleTimeframeConsistency, writeHedgeCycleTimeframeConsistency } from "../src/lib/hedgeCycleTimeframeConsistency.ts";

const stability = { generatedAt: "", datasetCount: 2, negativeExpectancyCount: 0, lowProfitFactorCount: 0, highRebateDependencyCount: 0, highMismatchRiskCount: 0, stabilityScore: 80, verdict: "pass" as const, reasons: [], datasets: [{ replayId: "a", symbol: "BTCUSDT", timeframe: "5m", hedgeCycleNetExpectancy: 1, hedgeCycleProfitFactorNet: 1.2, combinedDrawdown: 0, rebateDependency: "low", legMismatchRisk: "low" as const, exposureVerdict: "pass" }, { replayId: "b", symbol: "BTCUSDT", timeframe: "15m", hedgeCycleNetExpectancy: 1, hedgeCycleProfitFactorNet: 1.2, combinedDrawdown: 0, rebateDependency: "low", legMismatchRisk: "low" as const, exposureVerdict: "pass" }] };

test("hedge cycle timeframe consistency passes aligned timeframes", () => {
  assert.equal(buildHedgeCycleTimeframeConsistency(stability).verdict, "pass");
});

test("hedge cycle timeframe consistency warns on sign conflict", () => {
  assert.equal(buildHedgeCycleTimeframeConsistency({ ...stability, datasets: [stability.datasets[0]!, { ...stability.datasets[1]!, hedgeCycleNetExpectancy: -1 }] }).verdict, "warning");
});

test("hedge cycle timeframe consistency reports preferred timeframe under conflict", () => {
  assert.equal(buildHedgeCycleTimeframeConsistency({ ...stability, datasets: [stability.datasets[0]!, { ...stability.datasets[1]!, hedgeCycleNetExpectancy: -1 }] }).preferredResearchTimeframe, "15m");
});

test("hedge cycle timeframe consistency needs more data", () => {
  assert.equal(buildHedgeCycleTimeframeConsistency({ ...stability, datasetCount: 0, datasets: [] }).verdict, "needs_more_data");
});

test("hedge cycle timeframe consistency writes report", () => {
  const dir = mkdtempSync(join(tmpdir(), "timeframe-"));
  assert.equal(writeHedgeCycleTimeframeConsistency(buildHedgeCycleTimeframeConsistency(stability), join(dir, "t.json"), join(dir, "t.md")).consistencyScore, 80);
});
