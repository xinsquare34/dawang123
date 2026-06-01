import test from "node:test";
import assert from "node:assert/strict";
import { auditRebateDependency, calculateCost } from "../src/lib/feeRebateModel.ts";

test("rebateRate 60% produces correct effective cost", () => {
  const cost = calculateCost({
    notional: 10000,
    feeRate: 0.0005,
    rebateRate: 0.6,
    spreadPct: 0,
    slippagePct: 0,
    fundingRate: 0,
    holdingPeriodFactor: 1,
    grossPnL: 20
  });
  assert.equal(cost.feePaid, 5);
  assert.equal(cost.rebateReceived, 3);
  assert.equal(cost.effectiveFee, 2);
  assert.equal(cost.netPnLAfterAllCosts, 18);
});

test("withoutRebatePnL below zero rejects live candidacy", () => {
  const audit = auditRebateDependency({
    grossPnL: 20,
    withRebatePnL: 10,
    withoutRebatePnL: -5,
    feePaid: 50,
    rebateReceived: 30,
    effectiveFee: 20,
    slippageCost: 2,
    fundingCost: 0,
    netPnLAfterAllCosts: 10,
    tradeCount: 100,
    avgEdgePerTrade: 0.002,
    estimatedCostBuffer: 0.001
  });
  assert.equal(audit.rebateDependency, "high");
  assert.equal(audit.verdict, "reject_for_live");
  assert.equal(audit.reason, "strategy_only_profitable_with_rebate");
});

test("rebatePnLShare above 50% rejects live candidacy", () => {
  const audit = auditRebateDependency({
    grossPnL: 100,
    withRebatePnL: 10,
    withoutRebatePnL: 2,
    feePaid: 30,
    rebateReceived: 8,
    effectiveFee: 22,
    slippageCost: 5,
    fundingCost: 0,
    netPnLAfterAllCosts: 10,
    tradeCount: 80,
    avgEdgePerTrade: 0.003,
    estimatedCostBuffer: 0.001
  });
  assert.equal(audit.verdict, "reject_for_live");
  assert.equal(audit.reason, "rebate_dependency_too_high");
});

test("normal low rebate dependency can continue validation", () => {
  const audit = auditRebateDependency({
    grossPnL: 120,
    withRebatePnL: 90,
    withoutRebatePnL: 85,
    feePaid: 10,
    rebateReceived: 5,
    effectiveFee: 5,
    slippageCost: 20,
    fundingCost: 5,
    netPnLAfterAllCosts: 90,
    tradeCount: 80,
    avgEdgePerTrade: 0.004,
    estimatedCostBuffer: 0.001
  });
  assert.equal(audit.rebateDependency, "low");
  assert.equal(audit.verdict, "continue_validation");
});

test("extreme high trade count with thin edge is rejected as fee farming risk", () => {
  const audit = auditRebateDependency({
    grossPnL: 20,
    withRebatePnL: 1,
    withoutRebatePnL: 0.5,
    feePaid: 10,
    rebateReceived: 6,
    effectiveFee: 4,
    slippageCost: 15,
    fundingCost: 0,
    netPnLAfterAllCosts: 1,
    tradeCount: 2000,
    avgEdgePerTrade: 0.0004,
    estimatedCostBuffer: 0.001
  });
  assert.equal(audit.possibleFeeFarmingPattern, true);
  assert.equal(audit.verdict, "reject");
  assert.ok(audit.reasons.includes("possible_fee_farming_pattern"));
});
