import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { calculateDualAccountRobustness, writeDualAccountRobustnessScore } from "../src/lib/dualAccountRobustnessScore.ts";

const stability = { generatedAt: "", datasetCount: 4, negativeExpectancyCount: 0, lowProfitFactorCount: 0, highRebateDependencyCount: 0, highMismatchRiskCount: 0, stabilityScore: 90, verdict: "pass" as const, reasons: [], datasets: [{ replayId: "r", symbol: "BTC", timeframe: "5m", hedgeCycleNetExpectancy: 1, hedgeCycleProfitFactorNet: 1.2, combinedDrawdown: 1, rebateDependency: "low", legMismatchRisk: "low" as const, exposureVerdict: "pass" }] };
const regime = { generatedAt: "", regimes: [], failedBreakoutStatus: "improved" as const, blockedRegimes: [], verdict: "pass" as const, reasons: [] };
const timeframe = { generatedAt: "", symbols: ["BTC"], timeframes: ["5m", "15m"], consistencyScore: 80, conflictWarnings: [], preferredResearchTimeframe: null, verdict: "pass" as const };

test("dual robustness needs replay evidence", () => {
  assert.equal(calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: false }).verdict, "needs_more_data");
});

test("dual robustness rejects high mismatch", () => {
  assert.equal(calculateDualAccountRobustness({ stability: { ...stability, highMismatchRiskCount: 1 }, regime, timeframe, hasDualReplay: true }).verdict, "reject");
});

test("dual robustness caps failed regime at research only", () => {
  assert.equal(calculateDualAccountRobustness({ stability, regime: { ...regime, verdict: "reject" }, timeframe, hasDualReplay: true }).verdict, "research_only");
});

test("dual robustness computes bounded score", () => {
  const score = calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: true });
  assert.ok(score.totalScore >= 0 && score.totalScore <= 100);
});

test("dual robustness writes score", () => {
  const dir = mkdtempSync(join(tmpdir(), "robustness-"));
  assert.ok(writeDualAccountRobustnessScore(calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: true }), join(dir, "score.json")).totalScore >= 0);
});
