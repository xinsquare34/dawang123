import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { evaluateDualAccountPaperReplayEligibility, writeDualAccountPaperReplayEligibility } from "../src/lib/dualAccountPaperReplayEligibilityGate.ts";

const stability = { generatedAt: "", datasetCount: 4, negativeExpectancyCount: 0, lowProfitFactorCount: 0, highRebateDependencyCount: 0, highMismatchRiskCount: 0, stabilityScore: 90, verdict: "pass" as const, reasons: [], datasets: [{ replayId: "r", symbol: "BTC", timeframe: "5m", hedgeCycleNetExpectancy: 1, hedgeCycleProfitFactorNet: 1.2, combinedDrawdown: 1, rebateDependency: "low", legMismatchRisk: "low" as const, exposureVerdict: "pass" }] };
const regime = { generatedAt: "", regimes: [], failedBreakoutStatus: "improved" as const, blockedRegimes: [], verdict: "pass" as const, reasons: [] };
const timeframe = { generatedAt: "", symbols: ["BTC"], timeframes: ["5m", "15m"], consistencyScore: 80, conflictWarnings: [], preferredResearchTimeframe: null, verdict: "pass" as const };

test("dual paper replay eligibility passes complete evidence", () => {
  assert.equal(evaluateDualAccountPaperReplayEligibility({ replayCount: 4, journalCount: 4, equityCount: 4, exposureCount: 4, mismatchCount: 4, stability, regime, timeframe }).eligibleForExpandedPaperReplay, true);
});

test("dual paper replay eligibility blocks single dataset", () => {
  assert.equal(evaluateDualAccountPaperReplayEligibility({ replayCount: 1, journalCount: 1, equityCount: 1, exposureCount: 1, mismatchCount: 1, stability, regime, timeframe }).eligibleForExpandedPaperReplay, false);
});

test("dual paper replay eligibility blocks high rebate dependency", () => {
  assert.ok(evaluateDualAccountPaperReplayEligibility({ replayCount: 4, journalCount: 4, equityCount: 4, exposureCount: 4, mismatchCount: 4, stability: { ...stability, highRebateDependencyCount: 1 }, regime, timeframe }).blockingReasons.includes("rebateDependencyPass"));
});

test("dual paper replay eligibility blocks regime failure", () => {
  assert.ok(evaluateDualAccountPaperReplayEligibility({ replayCount: 4, journalCount: 4, equityCount: 4, exposureCount: 4, mismatchCount: 4, stability, regime: { ...regime, verdict: "reject" }, timeframe }).blockingReasons.includes("regimeAuditPass"));
});

test("dual paper replay eligibility writes file", () => {
  const dir = mkdtempSync(join(tmpdir(), "elig-"));
  assert.equal(writeDualAccountPaperReplayEligibility(evaluateDualAccountPaperReplayEligibility({ replayCount: 4, journalCount: 4, equityCount: 4, exposureCount: 4, mismatchCount: 4, stability, regime, timeframe }), join(dir, "e.json")).eligibleForExpandedPaperReplay, true);
});
