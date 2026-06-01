import test from "node:test";
import assert from "node:assert/strict";
import { computeHedgeBook } from "../src/lib/hedgeBook.ts";
import { createDefaultVirtualAccounts } from "../src/lib/virtualAccounts.ts";

test("hedge ratio and net exposure are calculated from virtual positions", () => {
  const { accountA, accountB } = createDefaultVirtualAccounts(10000);
  accountA.openPositions = [{ id: "a", side: "long", entryPrice: 100, quantity: 10, entryBar: 0, stopLossPrice: 99, takeProfitPrice: 102, trailingStartPct: 0.01, trailingCallbackPct: 0.004, peakPrice: 100, troughPrice: 100 }];
  accountB.openPositions = [{ id: "b", side: "short", entryPrice: 100, quantity: 8, entryBar: 0, stopLossPrice: 101, takeProfitPrice: 98, trailingStartPct: 0.01, trailingCallbackPct: 0.004, peakPrice: 100, troughPrice: 100 }];
  const book = computeHedgeBook(accountA, accountB);
  assert.equal(book.longExposure, 1000);
  assert.equal(book.shortExposure, 800);
  assert.equal(book.netExposure, 200);
  assert.equal(book.grossExposure, 1800);
  assert.equal(book.hedgeRatio, 1.25);
});

test("hedge failure is flagged when both virtual accounts lose", () => {
  const { accountA, accountB } = createDefaultVirtualAccounts(10000);
  accountA.realizedPnL = -50;
  accountB.realizedPnL = -30;
  const book = computeHedgeBook(accountA, accountB);
  assert.equal(book.riskState, "hedge_failure");
});
