import test from "node:test";
import assert from "node:assert/strict";
import { closePosition, simulateEntry } from "../src/lib/marketSimulator.ts";
import { applyTradeRecord, assertNoSelfTradePath, assertVirtualOnlyAccounts, createDefaultVirtualAccounts } from "../src/lib/virtualAccounts.ts";

const simulatorConfig = {
  takerFeeRate: 0.0005,
  rebateRate: 0.6,
  slippagePct: 0.0005,
  fundingRate: 0,
  barsPerFundingPeriod: 480
};

test("A/B virtual accounts accept only MarketSimulator external virtual market fills", () => {
  const { accountA, accountB } = createDefaultVirtualAccounts(10000);
  const entry = simulateEntry({
    side: "long",
    bar: { timestamp: 1, open: 100, high: 101, low: 99, close: 100, volume: 1000 },
    barIndex: 1,
    notional: 1000,
    stopLossPct: 0.01,
    takeProfitPct: 0.02,
    trailingStartPct: 0.01,
    trailingCallbackPct: 0.004,
    config: simulatorConfig
  });
  const trade = closePosition({
    position: entry.position,
    exitBar: { timestamp: 2, open: 101, high: 102, low: 100, close: 101, volume: 1000 },
    exitBarIndex: 2,
    accountId: accountA.id,
    reason: "takeprofit",
    config: simulatorConfig
  });
  const updated = applyTradeRecord(accountA, trade);
  assert.equal(updated.tradeHistory[0]?.source, "MarketSimulator");
  assert.equal(updated.tradeHistory[0]?.counterparty, "external_virtual_market");
  assert.doesNotThrow(() => assertVirtualOnlyAccounts([updated, accountB]));
});

test("A/B cross-account internal fill attempts are blocked", () => {
  const { accountA, accountB } = createDefaultVirtualAccounts(10000);
  assert.throws(
    () => assertNoSelfTradePath({ fromAccountId: accountA.id, toAccountId: accountB.id, counterparty: accountB.id }),
    /SYSTEM BLOCKED/
  );
  assert.throws(() => assertNoSelfTradePath({ fromAccountId: accountA.id, toAccountId: accountA.id }), /SYSTEM BLOCKED/);
});

test("VirtualAccount rejects real account credential-like fields", () => {
  const { accountA } = createDefaultVirtualAccounts(10000);
  const contaminated = { ...accountA, realAccountId: "forbidden" };
  assert.throws(() => assertVirtualOnlyAccounts([contaminated]), /SYSTEM BLOCKED/);
});
