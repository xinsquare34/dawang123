export type HedgeLegSide = "long" | "short";
export type HedgeLegStatus = "planned" | "opened" | "closed" | "failed" | "missing" | "simulated_only";
export type HedgeCycleStatus = "planned" | "active" | "closed" | "broken" | "rejected" | "simulated_only";
export type HedgeCycleVerdict = "win" | "loss" | "breakeven" | "invalid" | "blocked";

export interface HedgeLeg {
  legId: string;
  accountId: string;
  side: HedgeLegSide;
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  notional: number;
  grossPnl: number;
  feePaid: number;
  rebateReceived: number;
  slippageCost: number;
  fundingCost: number;
  netPnl: number;
  status: HedgeLegStatus;
  exitReason: string;
}

export interface HedgeCycle {
  cycleId: string;
  symbol: string;
  timeframe: string;
  openTime: number;
  closeTime: number;
  strategyVersionId: string;
  hedgeIntentId: string;
  longLeg: HedgeLeg | null;
  shortLeg: HedgeLeg | null;
  hedgeRatio: number;
  grossExposure: number;
  netExposure: number;
  netExposurePct: number;
  totalFee: number;
  totalRebate: number;
  totalSlippage: number;
  totalFunding: number;
  executionMismatchCost: number;
  hedgeCycleGrossPnl: number;
  hedgeCycleNetPnl: number;
  hedgeCycleNetWithoutRebate: number;
  hedgeCycleNetWithRebate: number;
  rebateDependencyPct: number;
  cycleStatus: HedgeCycleStatus;
  cycleVerdict: HedgeCycleVerdict;
}

export interface HedgeCycleValidation {
  verdict: "pass" | "blocked";
  blockingReasons: string[];
  warnings: string[];
}

export function createHedgeLeg(input: Omit<HedgeLeg, "notional" | "grossPnl" | "netPnl">): HedgeLeg {
  const notional = input.entryPrice * input.quantity;
  const grossPnl = input.side === "long"
    ? (input.exitPrice - input.entryPrice) * input.quantity
    : (input.entryPrice - input.exitPrice) * input.quantity;
  const netPnl = grossPnl - input.feePaid + input.rebateReceived - input.slippageCost - input.fundingCost;
  return { ...input, notional, grossPnl, netPnl };
}

function exposure(longLeg: HedgeLeg | null, shortLeg: HedgeLeg | null): { hedgeRatio: number; grossExposure: number; netExposure: number; netExposurePct: number } {
  const longNotional = longLeg?.notional ?? 0;
  const shortNotional = shortLeg?.notional ?? 0;
  const grossExposure = longNotional + shortNotional;
  const netExposure = longNotional - shortNotional;
  return {
    hedgeRatio: longNotional === 0 ? 0 : shortNotional / longNotional,
    grossExposure,
    netExposure,
    netExposurePct: grossExposure === 0 ? 0 : Math.abs(netExposure) / grossExposure
  };
}

export function createHedgeCycle(input: {
  cycleId: string;
  symbol: string;
  timeframe: string;
  openTime: number;
  closeTime: number;
  strategyVersionId: string;
  hedgeIntentId: string;
  longLeg: HedgeLeg | null;
  shortLeg: HedgeLeg | null;
  executionMismatchCost?: number | undefined;
  cycleStatus?: HedgeCycleStatus | undefined;
}): HedgeCycle {
  const legs = [input.longLeg, input.shortLeg].filter(Boolean) as HedgeLeg[];
  const totalFee = legs.reduce((sum, leg) => sum + leg.feePaid, 0);
  const totalRebate = legs.reduce((sum, leg) => sum + leg.rebateReceived, 0);
  const totalSlippage = legs.reduce((sum, leg) => sum + leg.slippageCost, 0);
  const totalFunding = legs.reduce((sum, leg) => sum + leg.fundingCost, 0);
  const hedgeCycleGrossPnl = legs.reduce((sum, leg) => sum + leg.grossPnl, 0);
  const executionMismatchCost = input.executionMismatchCost ?? 0;
  const hedgeCycleNetWithoutRebate = hedgeCycleGrossPnl - totalFee - totalSlippage - totalFunding - executionMismatchCost;
  const hedgeCycleNetWithRebate = hedgeCycleNetWithoutRebate + totalRebate;
  const hedgeCycleNetPnl = legs.reduce((sum, leg) => sum + leg.netPnl, 0) - executionMismatchCost;
  const exp = exposure(input.longLeg, input.shortLeg);
  const validPair = Boolean(input.longLeg && input.shortLeg);
  const cycleVerdict: HedgeCycleVerdict = !validPair ? "invalid" : hedgeCycleNetPnl > 0 ? "win" : hedgeCycleNetPnl < 0 ? "loss" : "breakeven";
  return {
    cycleId: input.cycleId,
    symbol: input.symbol,
    timeframe: input.timeframe,
    openTime: input.openTime,
    closeTime: input.closeTime,
    strategyVersionId: input.strategyVersionId,
    hedgeIntentId: input.hedgeIntentId,
    longLeg: input.longLeg,
    shortLeg: input.shortLeg,
    ...exp,
    totalFee,
    totalRebate,
    totalSlippage,
    totalFunding,
    executionMismatchCost,
    hedgeCycleGrossPnl,
    hedgeCycleNetPnl,
    hedgeCycleNetWithoutRebate,
    hedgeCycleNetWithRebate,
    rebateDependencyPct: Math.abs(hedgeCycleNetWithRebate) === 0 ? 0 : totalRebate / Math.max(1e-9, Math.abs(hedgeCycleNetWithRebate)),
    cycleStatus: input.cycleStatus ?? (validPair ? "closed" : "broken"),
    cycleVerdict
  };
}

export function bindLongShortLegs(input: Omit<Parameters<typeof createHedgeCycle>[0], "longLeg" | "shortLeg"> & { legs: HedgeLeg[] }): HedgeCycle {
  return createHedgeCycle({
    ...input,
    longLeg: input.legs.find((leg) => leg.side === "long") ?? null,
    shortLeg: input.legs.find((leg) => leg.side === "short") ?? null
  });
}

export function closeHedgeCycle(cycle: HedgeCycle, updates: Partial<Pick<HedgeCycle, "closeTime" | "cycleStatus">> = {}): HedgeCycle {
  return createHedgeCycle({ ...cycle, closeTime: updates.closeTime ?? cycle.closeTime, cycleStatus: updates.cycleStatus ?? "closed" });
}

export function validateHedgeCycle(cycle: HedgeCycle): HedgeCycleValidation {
  const blockingReasons = [
    ...(cycle.longLeg ? [] : ["long_leg_missing"]),
    ...(cycle.shortLeg ? [] : ["short_leg_missing"]),
    ...((cycle.longLeg?.quantity ?? 0) <= 0 ? ["long_leg_quantity_invalid"] : []),
    ...((cycle.shortLeg?.quantity ?? 0) <= 0 ? ["short_leg_quantity_invalid"] : [])
  ];
  const warnings = [
    ...(cycle.netExposurePct > 0.2 ? ["net_exposure_above_20pct"] : []),
    ...(cycle.rebateDependencyPct > 0.5 ? ["rebate_dependency_high"] : [])
  ];
  return { verdict: blockingReasons.length > 0 ? "blocked" : "pass", blockingReasons, warnings };
}

export function summarizeHedgeCycle(cycle: HedgeCycle): { cycleId: string; netPnl: number; netWithoutRebate: number; verdict: HedgeCycleVerdict; diagnosticLegs: number } {
  return {
    cycleId: cycle.cycleId,
    netPnl: cycle.hedgeCycleNetPnl,
    netWithoutRebate: cycle.hedgeCycleNetWithoutRebate,
    verdict: cycle.cycleVerdict,
    diagnosticLegs: [cycle.longLeg, cycle.shortLeg].filter(Boolean).length
  };
}
