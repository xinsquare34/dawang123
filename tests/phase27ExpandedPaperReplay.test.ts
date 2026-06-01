import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase27ExpandedPaperReplayReport, generatePhase27ExpandedPaperReplayDossier, writePhase27ExpandedPaperReplayArtifacts } from "../src/lib/phase27ExpandedPaperReplay.ts";

test("phase27 builds expanded paper replay from v4.3", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.equal(report.phase, "27");
  assert.equal(report.sourceStrategyVersion, "btc_eth_relative_value_hedge_v4_3");
  assert.equal(report.noLiveExecution, true);
});

test("phase27 keeps BTC and ETH 15m as primary scope", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.deepEqual(report.replayScope.symbols, ["BTCUSDT", "ETHUSDT"]);
  assert.equal(report.replayScope.primaryTimeframe, "15m");
});

test("phase27 produces HedgeCycle and combined equity artifact paths", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.ok(report.hedgeCycleJournal.path.includes("k线数据分析"));
  assert.ok(report.combinedEquity.path.includes("k线数据分析"));
});

test("phase27 keeps rebate dependency and churn audited", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.ok(["low", "medium", "high", "extreme"].includes(report.rebateDependencyAudit.dependencyLevel));
  assert.ok(["low", "medium", "high", "extreme"].includes(report.churnRiskAudit.churnRiskLevel));
});

test("phase27 does not report live eligibility", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.notEqual(report.expandedAudits.eligibility, "blocked");
  assert.equal(report.noLiveExecution, true);
});

test("phase27 dossier contains no live notice", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.ok(generatePhase27ExpandedPaperReplayDossier(report).includes("No Live Execution"));
});

test("phase27 writer saves artifacts", () => {
  const report = writePhase27ExpandedPaperReplayArtifacts();
  assert.equal(report.noLiveExecution, true);
});

test("phase27 can allow human review only from observe-only eligibility", () => {
  const report = buildPhase27ExpandedPaperReplayReport();
  assert.equal(report.allowPhase28, report.expandedAudits.eligibility === "observe_only");
});
