import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNoTradeDecision, recordNoTradeOpportunity, summarizeNoTradeDecisions } from "../src/lib/noTradePolicy.ts";

test("no-trade decision defaults to research no_trade", () => {
  const decision = evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "insufficient_edge" });
  assert.equal(decision.verdict, "no_trade");
  assert.equal(decision.wouldHaveOpenedLegacyCycle, true);
});

test("hard blocked no-trade records blocked verdict", () => {
  const decision = evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "failed_breakout_risk", hardBlock: true });
  assert.equal(decision.verdict, "blocked");
});

test("recordNoTradeOpportunity appends immutably", () => {
  const decision = evaluateNoTradeDecision({ timestamp: 1, symbol: "ETHUSDT", timeframe: "15m", reason: "rebate_dependency_high" });
  const next = recordNoTradeOpportunity([], decision);
  assert.equal(next.length, 1);
});

test("summarizeNoTradeDecisions counts reasons", () => {
  const summary = summarizeNoTradeDecisions([
    evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "insufficient_edge", avoidedRiskEstimate: 2 }),
    evaluateNoTradeDecision({ timestamp: 2, symbol: "BTCUSDT", timeframe: "5m", reason: "insufficient_edge", avoidedRiskEstimate: 3 })
  ]);
  assert.equal(summary.byReason.insufficient_edge, 2);
  assert.equal(summary.avoidedRiskEstimate, 5);
});

test("summarizeNoTradeDecisions warns on missed opportunity dominance", () => {
  const summary = summarizeNoTradeDecisions([
    evaluateNoTradeDecision({ timestamp: 1, symbol: "BTCUSDT", timeframe: "5m", reason: "regime_not_supported", avoidedRiskEstimate: 1, missedOpportunityEstimate: 5 })
  ]);
  assert.equal(summary.verdict, "warning");
});
