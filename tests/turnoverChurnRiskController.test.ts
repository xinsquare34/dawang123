import test from "node:test";
import assert from "node:assert/strict";
import { evaluateChurnRisk } from "../src/lib/turnoverChurnRiskController.ts";

test("churn controller passes low turnover", () => {
  const report = evaluateChurnRisk({ cycleCount: 5, grossTurnover: 1000, netPnl: 10, feeTotal: 1, rebateTotal: 0.5, grossEdge: 40 });
  assert.equal(report.verdict, "pass");
});

test("churn controller warns on high turnover", () => {
  const report = evaluateChurnRisk({ cycleCount: 50, grossTurnover: 20000, netPnl: 10, feeTotal: 2, rebateTotal: 1, grossEdge: 40 });
  assert.equal(report.churnRiskLevel, "high");
});

test("churn controller rejects extreme fee drag", () => {
  const report = evaluateChurnRisk({ cycleCount: 50, grossTurnover: 1000, netPnl: 10, feeTotal: 90, rebateTotal: 1, grossEdge: 100 });
  assert.equal(report.verdict, "reject");
});

test("churn controller detects rebate share", () => {
  const report = evaluateChurnRisk({ cycleCount: 50, grossTurnover: 1000, netPnl: 10, feeTotal: 1, rebateTotal: 8, grossEdge: 100 });
  assert.equal(report.reasons.includes("rebate_share_high"), true);
});

test("churn controller handles zero net pnl", () => {
  const report = evaluateChurnRisk({ cycleCount: 1, grossTurnover: 1000, netPnl: 0, feeTotal: 1, rebateTotal: 0, grossEdge: 10 });
  assert.equal(report.turnoverToNetProfitRatio, null);
});
