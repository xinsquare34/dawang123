import type { AccountAction, Side, TradeRecord, VirtualAccount } from "./types.ts";

export function createVirtualAccount(input: {
  id: string;
  name: string;
  sideBias: "long" | "short" | "neutral";
  virtualBalanceUSDT: number;
}): VirtualAccount {
  const allowedActions: AccountAction[] =
    input.sideBias === "long"
      ? ["long", "close_long"]
      : input.sideBias === "short"
        ? ["short", "close_short"]
        : ["long", "close_long", "short", "close_short"];

  return {
    id: input.id,
    name: input.name,
    sideBias: input.sideBias,
    allowedActions,
    virtualBalanceUSDT: input.virtualBalanceUSDT,
    equity: input.virtualBalanceUSDT,
    openPositions: [],
    realizedPnL: 0,
    unrealizedPnL: 0,
    feePaid: 0,
    rebateReceived: 0,
    netFee: 0,
    slippageCost: 0,
    fundingCost: 0,
    maxDrawdown: 0,
    peakEquity: input.virtualBalanceUSDT,
    tradeHistory: []
  };
}

export function createDefaultVirtualAccounts(initialBalance = 10000): { accountA: VirtualAccount; accountB: VirtualAccount } {
  return {
    accountA: createVirtualAccount({
      id: "account_a_long_bias",
      name: "Long Bias Virtual Account",
      sideBias: "long",
      virtualBalanceUSDT: initialBalance
    }),
    accountB: createVirtualAccount({
      id: "account_b_short_bias",
      name: "Short Bias Virtual Account",
      sideBias: "short",
      virtualBalanceUSDT: initialBalance
    })
  };
}

export function validateAccountAction(account: VirtualAccount, action: AccountAction): void {
  if (!account.allowedActions.includes(action)) {
    throw new Error(`Action ${action} is forbidden for ${account.name}`);
  }
}

export function actionForSide(side: Side, isClose = false): AccountAction {
  if (side === "long") return isClose ? "close_long" : "long";
  return isClose ? "close_short" : "short";
}

export function applyTradeRecord(account: VirtualAccount, trade: TradeRecord): VirtualAccount {
  if (trade.source !== "MarketSimulator" || trade.counterparty !== "external_virtual_market") {
    throw new Error("Virtual accounts only accept fills from MarketSimulator external virtual market");
  }
  assertNoSelfTradePath({
    fromAccountId: trade.accountId,
    toAccountId: trade.counterparty,
    counterparty: trade.counterparty
  });
  const realizedPnL = account.realizedPnL + trade.netPnLAfterAllCosts;
  const equity = account.virtualBalanceUSDT + realizedPnL + account.unrealizedPnL;
  const peakEquity = Math.max(account.peakEquity, equity);
  const maxDrawdown = peakEquity > 0 ? Math.max(account.maxDrawdown, (peakEquity - equity) / peakEquity) : account.maxDrawdown;

  return {
    ...account,
    equity,
    realizedPnL,
    feePaid: account.feePaid + trade.feePaid,
    rebateReceived: account.rebateReceived + trade.rebateReceived,
    netFee: account.netFee + trade.effectiveFee,
    slippageCost: account.slippageCost + trade.slippageCost,
    fundingCost: account.fundingCost + trade.fundingCost,
    peakEquity,
    maxDrawdown,
    tradeHistory: [...account.tradeHistory, trade]
  };
}

export function markToMarket(account: VirtualAccount, price: number): VirtualAccount {
  const unrealizedPnL = account.openPositions.reduce((sum, position) => {
    const direction = position.side === "long" ? 1 : -1;
    return sum + (price - position.entryPrice) * position.quantity * direction;
  }, 0);
  const equity = account.virtualBalanceUSDT + account.realizedPnL + unrealizedPnL;
  const peakEquity = Math.max(account.peakEquity, equity);
  const maxDrawdown = peakEquity > 0 ? Math.max(account.maxDrawdown, (peakEquity - equity) / peakEquity) : account.maxDrawdown;
  return { ...account, unrealizedPnL, equity, peakEquity, maxDrawdown };
}

export function assertNoSelfTradePath(input: {
  fromAccountId: string;
  toAccountId?: string;
  counterparty?: string;
  accountAId?: string;
  accountBId?: string;
}): void {
  if (input.toAccountId && input.fromAccountId === input.toAccountId) {
    throw new Error("SYSTEM BLOCKED: selfTradeAttempt is forbidden");
  }
  const accountAId = input.accountAId ?? "account_a_long_bias";
  const accountBId = input.accountBId ?? "account_b_short_bias";
  const aToB = input.fromAccountId === accountAId && (input.toAccountId === accountBId || input.counterparty === accountBId);
  const bToA = input.fromAccountId === accountBId && (input.toAccountId === accountAId || input.counterparty === accountAId);
  if (aToB || bToA || input.counterparty === "otherVirtualAccount") {
    throw new Error("SYSTEM BLOCKED: crossAccountInternalFill is forbidden");
  }
}

export function assertVirtualOnlyAccounts(accounts: VirtualAccount[]): void {
  for (const account of accounts) {
    const record = account as unknown as Record<string, unknown>;
    for (const forbidden of ["realAccountId", "exchangeAccountId", "apiKey", "secretKey", "privateKey"]) {
      if (forbidden in record) {
        throw new Error(`SYSTEM BLOCKED: ${forbidden} is forbidden on VirtualAccount`);
      }
    }
    for (const trade of account.tradeHistory) {
      if (trade.source !== "MarketSimulator" || trade.counterparty !== "external_virtual_market") {
        throw new Error("SYSTEM BLOCKED: VirtualAccount trade history contains non-market-simulator fill");
      }
      assertNoSelfTradePath({ fromAccountId: trade.accountId, toAccountId: trade.counterparty, counterparty: trade.counterparty });
    }
  }
}
