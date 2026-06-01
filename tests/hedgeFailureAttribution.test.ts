import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHedgeCycle, createHedgeLeg } from "../src/lib/hedgeCycle.ts";
import { buildHedgeFailureAttribution, writeHedgeFailureAttribution } from "../src/lib/hedgeFailureAttribution.ts";

function writeSummary(root: string, netExit = 99) {
  const dir = join(root, "replay_summaries");
  mkdirSync(dir, { recursive: true });
  const longLeg = createHedgeLeg({ legId: "l", accountId: "a", side: "long", entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: netExit, quantity: 1, feePaid: 0.1, rebateReceived: 0.06, slippageCost: 0.02, fundingCost: 0, status: "closed", exitReason: "failed_breakout" });
  const shortLeg = createHedgeLeg({ legId: "s", accountId: "b", side: "short", entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: netExit, quantity: 0.8, feePaid: 0.08, rebateReceived: 0.048, slippageCost: 0.02, fundingCost: 0, status: "closed", exitReason: "failed_breakout" });
  const cycle = createHedgeCycle({ cycleId: "c", symbol: "BTCUSDT", timeframe: "5m", openTime: 1, closeTime: 2, strategyVersionId: "v", hedgeIntentId: "failed_breakout", longLeg, shortLeg });
  writeFileSync(join(dir, "summary.json"), JSON.stringify({ replayId: "r", symbol: "BTCUSDT", timeframe: "5m", replayResult: { hedgeCycleJournal: [cycle], hedgeCycleMetrics: { hedgeCycleExpectancyNet: cycle.hedgeCycleNetPnl, hedgeCycleProfitFactorNet: 0 }, dualAccountRebateAudit: { dependencyLevel: "high", totalRebate: cycle.totalRebate } } }));
}

test("failure attribution reads replay summaries", () => {
  const root = mkdtempSync(join(tmpdir(), "attrib-"));
  writeSummary(root);
  assert.equal(buildHedgeFailureAttribution(root).negativeExpectancyContributors.length, 1);
});

test("failure attribution reports repair required", () => {
  const root = mkdtempSync(join(tmpdir(), "attrib-"));
  writeSummary(root);
  assert.equal(buildHedgeFailureAttribution(root).verdict, "repair_required");
});

test("failure attribution includes failed breakout target", () => {
  const root = mkdtempSync(join(tmpdir(), "attrib-"));
  writeSummary(root);
  assert.ok(buildHedgeFailureAttribution(root).topRepairTargets.includes("failed_breakout_hedge_defense_v2"));
});

test("failure attribution handles empty root", () => {
  const root = mkdtempSync(join(tmpdir(), "attrib-"));
  assert.equal(buildHedgeFailureAttribution(root).verdict, "insufficient_data");
});

test("failure attribution writes markdown and json", () => {
  const root = mkdtempSync(join(tmpdir(), "attrib-"));
  writeSummary(root);
  const out = join(root, "out.json");
  const md = join(root, "out.md");
  writeHedgeFailureAttribution(buildHedgeFailureAttribution(root), out, md);
  assert.match(readFileSync(md, "utf8"), /Hedge Failure Attribution/);
});
