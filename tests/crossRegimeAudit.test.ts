import test from "node:test";
import assert from "node:assert/strict";
import { auditCrossRegimePerformance } from "../src/lib/crossRegimeAudit.ts";

test("cross regime audit needs enough regime coverage", () => {
  const report = auditCrossRegimePerformance({ strategyName: "s", performances: [] });
  assert.equal(report.verdict, "needs_more_data");
});

test("cross regime audit allows research for healthy regimes", () => {
  const report = auditCrossRegimePerformance({ strategyName: "s", performances: [
    { regime: "trend_up", tradeCount: 30, netReturnAfterCost: 0.03, maxDrawdown: 0.05, winRate: 0.55, expectancy: 0.01, tcaVerdict: "pass" },
    { regime: "range", tradeCount: 25, netReturnAfterCost: 0.02, maxDrawdown: 0.04, winRate: 0.52, expectancy: 0.005, tcaVerdict: "pass" },
    { regime: "trend_down", tradeCount: 20, netReturnAfterCost: 0.01, maxDrawdown: 0.06, winRate: 0.5, expectancy: 0.004, tcaVerdict: "pass" }
  ] });
  assert.equal(report.verdict, "pass");
});

test("cross regime audit blocks poor panic performance", () => {
  const report = auditCrossRegimePerformance({ strategyName: "s", performances: [
    { regime: "trend_up", tradeCount: 30, netReturnAfterCost: 0.03, maxDrawdown: 0.05, winRate: 0.55, expectancy: 0.01, tcaVerdict: "pass" },
    { regime: "panic_drop", tradeCount: 10, netReturnAfterCost: -0.08, maxDrawdown: 0.25, winRate: 0.2, expectancy: -0.02, tcaVerdict: "reject" },
    { regime: "range", tradeCount: 20, netReturnAfterCost: 0.01, maxDrawdown: 0.04, winRate: 0.52, expectancy: 0.003, tcaVerdict: "pass" }
  ] });
  assert.equal(report.verdict, "reject");
  assert.ok(report.blockedRegimes.includes("panic_drop"));
});

test("cross regime audit marks regime-specific edge", () => {
  const report = auditCrossRegimePerformance({ strategyName: "s", performances: [
    { regime: "trend_up", tradeCount: 30, netReturnAfterCost: 0.03, maxDrawdown: 0.05, winRate: 0.55, expectancy: 0.01, tcaVerdict: "pass" },
    { regime: "range", tradeCount: 20, netReturnAfterCost: -0.01, maxDrawdown: 0.04, winRate: 0.45, expectancy: -0.002, tcaVerdict: "pass" },
    { regime: "trend_down", tradeCount: 20, netReturnAfterCost: -0.02, maxDrawdown: 0.04, winRate: 0.45, expectancy: -0.003, tcaVerdict: "pass" }
  ] });
  assert.ok(report.regimeOverfitWarnings.includes("regime_specific_edge_only"));
});
