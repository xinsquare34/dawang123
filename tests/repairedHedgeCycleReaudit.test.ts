import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHedgeCycle, createHedgeLeg } from "../src/lib/hedgeCycle.ts";
import { buildHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";
import { buildHedgeCycleRegimeAudit } from "../src/lib/hedgeCycleRegimeAudit.ts";
import { buildHedgeCycleTimeframeConsistency } from "../src/lib/hedgeCycleTimeframeConsistency.ts";
import { calculateDualAccountRobustness } from "../src/lib/dualAccountRobustnessScore.ts";
import { evaluateDualAccountPaperReplayEligibility } from "../src/lib/dualAccountPaperReplayEligibilityGate.ts";

function writeReplay(root: string) {
  const dir = join(root, "replay_summaries");
  mkdirSync(dir, { recursive: true });
  const longLeg = createHedgeLeg({ legId: "l", accountId: "a", side: "long", entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 102, quantity: 1, feePaid: 0.1, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "repair" });
  const shortLeg = createHedgeLeg({ legId: "s", accountId: "b", side: "short", entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 102, quantity: 0.8, feePaid: 0.08, rebateReceived: 0, slippageCost: 0, fundingCost: 0, status: "closed", exitReason: "repair" });
  const cycle = createHedgeCycle({ cycleId: "c", symbol: "BTCUSDT", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "v", hedgeIntentId: "i", longLeg, shortLeg });
  writeFileSync(join(dir, "s.json"), JSON.stringify({ replayId: "r", symbol: "BTCUSDT", timeframe: "5m", replayResult: { combinedDrawdown: 1, hedgeCycleJournal: [cycle], hedgeCycleMetrics: { hedgeCycleExpectancyNet: cycle.hedgeCycleNetPnl, hedgeCycleProfitFactorNet: 2 }, dualAccountRebateAudit: { dependencyLevel: "low" } }, mismatchArtifact: { verdict: "pass" }, exposureArtifact: { verdict: "pass" } }));
}

test("repaired stability can read replay root", () => {
  const root = mkdtempSync(join(tmpdir(), "reaudit-"));
  writeReplay(root);
  assert.equal(buildHedgeCycleStabilityAudit(root).datasetCount, 1);
});

test("repaired regime needs more data for empty stability", () => {
  const stability = buildHedgeCycleStabilityAudit(mkdtempSync(join(tmpdir(), "reaudit-")));
  assert.equal(buildHedgeCycleRegimeAudit(stability).verdict, "needs_more_data");
});

test("repaired timeframe reports needs more data with one dataset", () => {
  const root = mkdtempSync(join(tmpdir(), "reaudit-"));
  writeReplay(root);
  const stability = buildHedgeCycleStabilityAudit(root);
  assert.equal(buildHedgeCycleTimeframeConsistency(stability).verdict, "needs_more_data");
});

test("repaired robustness needs replay evidence", () => {
  const stability = buildHedgeCycleStabilityAudit(mkdtempSync(join(tmpdir(), "reaudit-")));
  const regime = buildHedgeCycleRegimeAudit(stability);
  const timeframe = buildHedgeCycleTimeframeConsistency(stability);
  assert.equal(calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: false }).verdict, "needs_more_data");
});

test("repaired eligibility blocks insufficient artifacts", () => {
  const stability = buildHedgeCycleStabilityAudit(mkdtempSync(join(tmpdir(), "reaudit-")));
  const regime = buildHedgeCycleRegimeAudit(stability);
  const timeframe = buildHedgeCycleTimeframeConsistency(stability);
  assert.equal(evaluateDualAccountPaperReplayEligibility({ replayCount: 0, journalCount: 0, equityCount: 0, exposureCount: 0, mismatchCount: 0, stability, regime, timeframe }).eligibleForExpandedPaperReplay, false);
});
