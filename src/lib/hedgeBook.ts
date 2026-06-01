import type { HedgeBook, VirtualAccount } from "./types.ts";

export interface HedgeRiskLimits {
  maxNetExposurePct: number;
  maxGrossExposurePct: number;
  minHedgeRatio: number;
  maxHedgeRatio: number;
}

export const DEFAULT_HEDGE_LIMITS: HedgeRiskLimits = {
  maxNetExposurePct: 0.2,
  maxGrossExposurePct: 2,
  minHedgeRatio: 0.6,
  maxHedgeRatio: 1.4
};

export function accountExposure(account: VirtualAccount): { longExposure: number; shortExposure: number } {
  return account.openPositions.reduce(
    (acc, position) => {
      const exposure = position.entryPrice * position.quantity;
      if (position.side === "long") acc.longExposure += exposure;
      else acc.shortExposure += exposure;
      return acc;
    },
    { longExposure: 0, shortExposure: 0 }
  );
}

export function computeHedgeBook(accountA: VirtualAccount, accountB: VirtualAccount, limits = DEFAULT_HEDGE_LIMITS): HedgeBook {
  const exposureA = accountExposure(accountA);
  const exposureB = accountExposure(accountB);
  const longExposure = exposureA.longExposure + exposureB.longExposure;
  const shortExposure = exposureA.shortExposure + exposureB.shortExposure;
  const grossExposure = longExposure + shortExposure;
  const netExposure = Math.abs(longExposure - shortExposure);
  const equity = accountA.equity + accountB.equity;
  const hedgeRatio = shortExposure === 0 ? (longExposure === 0 ? 1 : Number.POSITIVE_INFINITY) : longExposure / shortExposure;
  const netPnLAfterAllCosts = accountA.realizedPnL + accountB.realizedPnL + accountA.unrealizedPnL + accountB.unrealizedPnL;
  const feePnL = -(accountA.netFee + accountB.netFee);
  const rebatePnL = accountA.rebateReceived + accountB.rebateReceived;
  const slippageCost = accountA.slippageCost + accountB.slippageCost;
  const fundingCost = accountA.fundingCost + accountB.fundingCost;
  const directionPnL = accountA.realizedPnL + accountB.realizedPnL - feePnL - rebatePnL + slippageCost + fundingCost;
  const basisPnL = netPnLAfterAllCosts - directionPnL;
  const hedgeEffectiveness = grossExposure === 0 ? 1 : Math.max(0, 1 - netExposure / grossExposure);
  const rebateDependencyScore = Math.min(1, Math.abs(rebatePnL) / Math.max(Math.abs(netPnLAfterAllCosts), 1e-9));
  const riskFlags: string[] = [];

  if (grossExposure > equity * limits.maxGrossExposurePct) riskFlags.push("gross_exposure_limit");
  if (grossExposure > 0 && netExposure / grossExposure > limits.maxNetExposurePct) riskFlags.push("net_exposure_limit");
  if (hedgeRatio < limits.minHedgeRatio || hedgeRatio > limits.maxHedgeRatio) riskFlags.push("hedge_ratio_out_of_range");
  if (accountA.realizedPnL + accountA.unrealizedPnL < 0 && accountB.realizedPnL + accountB.unrealizedPnL < 0) riskFlags.push("hedge_failure");
  if (rebateDependencyScore > 0.5) riskFlags.push("rebate_dependency_high");

  let riskState: HedgeBook["riskState"] = "normal";
  if (riskFlags.includes("hedge_failure")) riskState = "hedge_failure";
  else if (riskFlags.includes("rebate_dependency_high")) riskState = "reject";
  else if (riskFlags.length > 0) riskState = "blocked_new_entries";

  return {
    longExposure,
    shortExposure,
    netExposure,
    grossExposure,
    hedgeRatio: Number.isFinite(hedgeRatio) ? Math.round(hedgeRatio * 1e6) / 1e6 : hedgeRatio,
    directionPnL,
    basisPnL,
    feePnL,
    rebatePnL,
    slippageCost,
    fundingCost,
    netPnLAfterAllCosts,
    hedgeEffectiveness: Math.round(hedgeEffectiveness * 1e6) / 1e6,
    rebateDependencyScore: Math.round(rebateDependencyScore * 1e6) / 1e6,
    riskState,
    riskFlags
  };
}
