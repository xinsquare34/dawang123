import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNoTradeDecision } from "../src/lib/noTradePolicy.ts";
import { buildNoTradeOpportunityAudit } from "../src/lib/noTradeOpportunityAudit.ts";

test("no-trade audit passes when avoided loss dominates", () => {
  const audit = buildNoTradeOpportunityAudit({ decisions: [evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "insufficient_edge", avoidedRiskEstimate: 10 })], selectedCount: 10, qualityImproved: true });
  assert.equal(audit.verdict, "pass");
});

test("no-trade audit detects insufficient opportunities", () => {
  const audit = buildNoTradeOpportunityAudit({ decisions: [], selectedCount: 1, minSelected: 5 });
  assert.equal(audit.verdict, "insufficient_opportunities");
});

test("no-trade audit detects overfiltering", () => {
  const decisions = Array.from({ length: 200 }, (_, index) => evaluateNoTradeDecision({ timestamp: index, symbol: "BTCUSDT", timeframe: "5m", reason: "regime_not_supported", avoidedRiskEstimate: 1 }));
  const audit = buildNoTradeOpportunityAudit({ decisions, selectedCount: 1, minSelected: 1, qualityImproved: false });
  assert.equal(audit.verdict, "overfiltered");
});

test("no-trade audit reports top reasons", () => {
  const audit = buildNoTradeOpportunityAudit({ decisions: [evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "failed_breakout_risk" })], selectedCount: 5 });
  assert.deepEqual(audit.topNoTradeReasons, ["failed_breakout_risk"]);
});

test("no-trade audit estimates false blocks", () => {
  const audit = buildNoTradeOpportunityAudit({ decisions: [evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "failed_breakout_risk", avoidedRiskEstimate: 1, missedOpportunityEstimate: 5 })], selectedCount: 5 });
  assert.ok(audit.falseBlockEstimate > 0);
});
