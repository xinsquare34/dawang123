import type { HedgeCycle, HedgeLeg } from "./hedgeCycle.ts";
import { createHedgeCycle, createHedgeLeg } from "./hedgeCycle.ts";

export interface LegPnlInput {
  side: "long" | "short";
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  feePaid: number;
  rebateReceived: number;
  slippageCost: number;
  fundingCost: number;
}

export interface LegPnlBreakdown {
  grossPnl: number;
  netPnl: number;
  valid: boolean;
  reason: string;
}

export interface DualAccountPnlBreakdown {
  longLegGrossPnl: number;
  longLegNetPnl: number;
  shortLegGrossPnl: number;
  shortLegNetPnl: number;
  accountAGrossPnl: number;
  accountANetPnl: number;
  accountBGrossPnl: number;
  accountBNetPnl: number;
  hedgeCycleGrossPnl: number;
  hedgeCycleNetPnl: number;
  hedgeCycleNetWithoutRebate: number;
  hedgeCycleNetWithRebate: number;
  hedgeCycleTotalFee: number;
  hedgeCycleTotalRebate: number;
  hedgeCycleTotalSlippage: number;
  hedgeCycleTotalFunding: number;
  hedgeCycleExecutionMismatchCost: number;
  valid: boolean;
  blockingReasons: string[];
}

export function calculateLegPnl(input: LegPnlInput): LegPnlBreakdown {
  if (input.quantity <= 0) return { grossPnl: 0, netPnl: 0, valid: false, reason: "zero_or_negative_quantity" };
  const grossPnl = input.side === "long"
    ? (input.exitPrice - input.entryPrice) * input.quantity
    : (input.entryPrice - input.exitPrice) * input.quantity;
  const netPnl = grossPnl - input.feePaid + input.rebateReceived - input.slippageCost - input.fundingCost;
  return { grossPnl, netPnl, valid: true, reason: "valid" };
}

export function calculateHedgeCyclePnl(input: {
  longLeg: HedgeLeg | null;
  shortLeg: HedgeLeg | null;
  executionMismatchCost?: number | undefined;
}): DualAccountPnlBreakdown {
  const longLeg = input.longLeg;
  const shortLeg = input.shortLeg;
  const blockingReasons = [
    ...(longLeg ? [] : ["long_leg_missing"]),
    ...(shortLeg ? [] : ["short_leg_missing"]),
    ...((longLeg?.quantity ?? 1) <= 0 ? ["long_quantity_invalid"] : []),
    ...((shortLeg?.quantity ?? 1) <= 0 ? ["short_quantity_invalid"] : [])
  ];
  const legs = [longLeg, shortLeg].filter(Boolean) as HedgeLeg[];
  const hedgeCycleTotalFee = legs.reduce((sum, leg) => sum + leg.feePaid, 0);
  const hedgeCycleTotalRebate = legs.reduce((sum, leg) => sum + leg.rebateReceived, 0);
  const hedgeCycleTotalSlippage = legs.reduce((sum, leg) => sum + leg.slippageCost, 0);
  const hedgeCycleTotalFunding = legs.reduce((sum, leg) => sum + leg.fundingCost, 0);
  const hedgeCycleGrossPnl = legs.reduce((sum, leg) => sum + leg.grossPnl, 0);
  const hedgeCycleExecutionMismatchCost = input.executionMismatchCost ?? 0;
  const hedgeCycleNetWithoutRebate = hedgeCycleGrossPnl - hedgeCycleTotalFee - hedgeCycleTotalSlippage - hedgeCycleTotalFunding - hedgeCycleExecutionMismatchCost;
  const hedgeCycleNetWithRebate = hedgeCycleNetWithoutRebate + hedgeCycleTotalRebate;
  return {
    longLegGrossPnl: longLeg?.grossPnl ?? 0,
    longLegNetPnl: longLeg?.netPnl ?? 0,
    shortLegGrossPnl: shortLeg?.grossPnl ?? 0,
    shortLegNetPnl: shortLeg?.netPnl ?? 0,
    accountAGrossPnl: longLeg?.grossPnl ?? 0,
    accountANetPnl: longLeg?.netPnl ?? 0,
    accountBGrossPnl: shortLeg?.grossPnl ?? 0,
    accountBNetPnl: shortLeg?.netPnl ?? 0,
    hedgeCycleGrossPnl,
    hedgeCycleNetPnl: (longLeg?.netPnl ?? 0) + (shortLeg?.netPnl ?? 0) - hedgeCycleExecutionMismatchCost,
    hedgeCycleNetWithoutRebate,
    hedgeCycleNetWithRebate,
    hedgeCycleTotalFee,
    hedgeCycleTotalRebate,
    hedgeCycleTotalSlippage,
    hedgeCycleTotalFunding,
    hedgeCycleExecutionMismatchCost,
    valid: blockingReasons.length === 0,
    blockingReasons
  };
}

export function createAccountedHedgeCycle(input: {
  symbol: string;
  timeframe: string;
  strategyVersionId: string;
  hedgeIntentId: string;
  long: Omit<HedgeLeg, "legId" | "accountId" | "side" | "notional" | "grossPnl" | "netPnl" | "status" | "exitReason">;
  short: Omit<HedgeLeg, "legId" | "accountId" | "side" | "notional" | "grossPnl" | "netPnl" | "status" | "exitReason">;
  executionMismatchCost?: number | undefined;
}): HedgeCycle {
  const longLeg = createHedgeLeg({ ...input.long, legId: "long_leg", accountId: "virtual_account_a", side: "long", status: "closed", exitReason: "cycle_close" });
  const shortLeg = createHedgeLeg({ ...input.short, legId: "short_leg", accountId: "virtual_account_b", side: "short", status: "closed", exitReason: "cycle_close" });
  return createHedgeCycle({
    cycleId: `cycle_${input.symbol}_${input.timeframe}`,
    symbol: input.symbol,
    timeframe: input.timeframe,
    openTime: Math.min(longLeg.entryTime, shortLeg.entryTime),
    closeTime: Math.max(longLeg.exitTime, shortLeg.exitTime),
    strategyVersionId: input.strategyVersionId,
    hedgeIntentId: input.hedgeIntentId,
    longLeg,
    shortLeg,
    executionMismatchCost: input.executionMismatchCost
  });
}
