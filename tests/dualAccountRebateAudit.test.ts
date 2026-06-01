import test from "node:test";
import assert from "node:assert/strict";
import { auditDualAccountRebateDependency } from "../src/lib/dualAccountRebateAudit.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";

function cycle(fee = 1, rebate = 0.6, edge = 0.1) {
  return createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 100 + edge, quantity: 1, feePaid: fee, rebateReceived: rebate, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 100 - edge, quantity: 1, feePaid: fee, rebateReceived: rebate, slippageCost: 0, fundingCost: 0 } });
}

test("dual account rebate audit counts hedge cycles", () => {
  assert.equal(auditDualAccountRebateDependency([cycle()]).hedgeCycleCount, 1);
});

test("dual account rebate audit rejects profitable only after rebate", () => {
  assert.equal(auditDualAccountRebateDependency([cycle(1, 0.8, 0.3)]).verdict, "reject");
});

test("dual account rebate audit reports high dependency", () => {
  assert.ok(["high", "extreme"].includes(auditDualAccountRebateDependency([cycle(1, 0.8, 0.2)]).dependencyLevel));
});

test("dual account rebate audit passes low dependency", () => {
  assert.equal(auditDualAccountRebateDependency([cycle(0.05, 0.01, 2)]).verdict, "pass");
});

test("dual account rebate audit computes break even rate", () => {
  assert.notEqual(auditDualAccountRebateDependency([cycle(1, 0.8, 0.1)]).breakEvenRebateRate, null);
});
