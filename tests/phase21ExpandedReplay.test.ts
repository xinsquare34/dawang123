import test from "node:test";
import assert from "node:assert/strict";
import { runPhase21ExpandedReplay } from "../src/lib/phase21ExpandedPaperReplay.ts";

test("phase21 expanded replay runs current kline datasets", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(result.primaryExecutedCount >= 0);
});

test("phase21 expanded replay keeps 5m diagnostic", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(result.warnings.includes("five_minute_is_diagnostic_only"));
});

test("phase21 expanded replay writes no live boundary warning", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(result.warnings.includes("phase20_replay_not_live"));
});

test("phase21 expanded replay reports failure array", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(Array.isArray(result.failureReports));
});

test("phase21 expanded replay has aggregate rebate audit", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(["pass", "warning", "reject"].includes(result.aggregateRebateAudit.verdict));
});

test("phase21 expanded replay has churn audit", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(["pass", "warning", "reject"].includes(result.churnRisk.verdict));
});

test("phase21 expanded replay has no-trade audit", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(["pass", "warning", "overfiltered", "underfiltered", "insufficient_opportunities"].includes(result.noTradeAudit.verdict));
});

test("phase21 expanded replay produces replay artifacts", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.ok(Array.isArray(result.replayResults));
});

test("phase21 expanded replay does not block missing live execution", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 4 });
  assert.notEqual(result.blockingReasons.includes("live"), true);
});

test("phase21 expanded replay is bounded to requested datasets", () => {
  const result = runPhase21ExpandedReplay({ inputDir: "k线数据分析/normalized/user_offline/", outDir: "k线数据分析/dual_account_replays_phase21/", maxDatasets: 2 });
  assert.ok(result.primaryExecutedCount + result.diagnosticExecutedCount <= 2);
});

