import { calculateCost } from "./feeRebateModel.ts";
import type { OHLCVBar, Position, Side, TradeRecord } from "./types.ts";

export interface SimulatedEntry {
  position: Position;
  entryPrice: number;
  quantity: number;
}

export interface MarketSimulatorConfig {
  takerFeeRate: number;
  rebateRate: number;
  slippagePct: number;
  fundingRate: number;
  barsPerFundingPeriod: number;
}

export function createPosition(input: {
  id: string;
  side: Side;
  entryPrice: number;
  quantity: number;
  entryBar: number;
  stopLossPct: number;
  takeProfitPct: number;
  trailingStartPct: number;
  trailingCallbackPct: number;
}): Position {
  const stopLossPrice = input.side === "long" ? input.entryPrice * (1 - input.stopLossPct) : input.entryPrice * (1 + input.stopLossPct);
  const takeProfitPrice = input.side === "long" ? input.entryPrice * (1 + input.takeProfitPct) : input.entryPrice * (1 - input.takeProfitPct);
  return {
    id: input.id,
    side: input.side,
    entryPrice: input.entryPrice,
    quantity: input.quantity,
    entryBar: input.entryBar,
    stopLossPrice,
    takeProfitPrice,
    trailingStartPct: input.trailingStartPct,
    trailingCallbackPct: input.trailingCallbackPct,
    peakPrice: input.entryPrice,
    troughPrice: input.entryPrice
  };
}

export function simulateEntry(input: {
  side: Side;
  bar: OHLCVBar;
  barIndex: number;
  notional: number;
  stopLossPct: number;
  takeProfitPct: number;
  trailingStartPct: number;
  trailingCallbackPct: number;
  config: MarketSimulatorConfig;
}): SimulatedEntry {
  const slippageDirection = input.side === "long" ? 1 : -1;
  const entryPrice = input.bar.open * (1 + slippageDirection * input.config.slippagePct);
  const quantity = input.notional / entryPrice;
  return {
    entryPrice,
    quantity,
    position: createPosition({
      id: `pos_${input.barIndex}_${input.side}`,
      side: input.side,
      entryPrice,
      quantity,
      entryBar: input.barIndex,
      stopLossPct: input.stopLossPct,
      takeProfitPct: input.takeProfitPct,
      trailingStartPct: input.trailingStartPct,
      trailingCallbackPct: input.trailingCallbackPct
    })
  };
}

export function updateTrailing(position: Position, bar: OHLCVBar): Position {
  if (position.side === "long") {
    const peakPrice = Math.max(position.peakPrice, bar.high);
    const progress = (peakPrice - position.entryPrice) / position.entryPrice;
    const trailingStop = progress >= position.trailingStartPct ? peakPrice * (1 - position.trailingCallbackPct) : position.stopLossPrice;
    return { ...position, peakPrice, stopLossPrice: Math.max(position.stopLossPrice, trailingStop) };
  }
  const troughPrice = Math.min(position.troughPrice, bar.low);
  const progress = (position.entryPrice - troughPrice) / position.entryPrice;
  const trailingStop = progress >= position.trailingStartPct ? troughPrice * (1 + position.trailingCallbackPct) : position.stopLossPrice;
  return { ...position, troughPrice, stopLossPrice: Math.min(position.stopLossPrice, trailingStop) };
}

export function exitReason(position: Position, bar: OHLCVBar, barIndex: number, maxBarsInTrade: number): string | null {
  if (position.side === "long") {
    if (bar.low <= position.stopLossPrice) return "stoploss_or_trailing_stop";
    if (bar.high >= position.takeProfitPrice) return "takeprofit";
  } else {
    if (bar.high >= position.stopLossPrice) return "stoploss_or_trailing_stop";
    if (bar.low <= position.takeProfitPrice) return "takeprofit";
  }
  if (barIndex - position.entryBar >= maxBarsInTrade) return "time_stop";
  return null;
}

export function closePosition(input: {
  position: Position;
  exitBar: OHLCVBar;
  exitBarIndex: number;
  accountId: string;
  reason: string;
  config: MarketSimulatorConfig;
}): TradeRecord {
  const direction = input.position.side === "long" ? 1 : -1;
  const slippageDirection = input.position.side === "long" ? -1 : 1;
  const rawExit =
    input.reason === "takeprofit"
      ? input.position.takeProfitPrice
      : input.reason === "stoploss_or_trailing_stop"
        ? input.position.stopLossPrice
        : input.exitBar.open;
  const exitPrice = rawExit * (1 + slippageDirection * input.config.slippagePct);
  const notional = input.position.entryPrice * input.position.quantity;
  const grossPnL = (exitPrice - input.position.entryPrice) * input.position.quantity * direction;
  const holdingBars = Math.max(1, input.exitBarIndex - input.position.entryBar);
  const cost = calculateCost({
    notional,
    feeRate: input.config.takerFeeRate,
    rebateRate: input.config.rebateRate,
    spreadPct: input.exitBar.spreadPct ?? 0.0004,
    slippagePct: input.config.slippagePct,
    fundingRate: input.config.fundingRate,
    holdingPeriodFactor: holdingBars / input.config.barsPerFundingPeriod,
    grossPnL
  });
  const mfe =
    input.position.side === "long"
      ? (input.exitBar.high - input.position.entryPrice) / input.position.entryPrice
      : (input.position.entryPrice - input.exitBar.low) / input.position.entryPrice;
  const mae =
    input.position.side === "long"
      ? (input.exitBar.low - input.position.entryPrice) / input.position.entryPrice
      : (input.position.entryPrice - input.exitBar.high) / input.position.entryPrice;

  return {
    id: `trade_${input.position.id}_${input.exitBarIndex}`,
    accountId: input.accountId,
    side: input.position.side,
    entryBar: input.position.entryBar,
    exitBar: input.exitBarIndex,
    entryPrice: input.position.entryPrice,
    exitPrice,
    quantity: input.position.quantity,
    grossPnL: cost.grossPnL,
    feePaid: cost.feePaid,
    rebateReceived: cost.rebateReceived,
    effectiveFee: cost.effectiveFee,
    slippageCost: cost.slippageCost,
    fundingCost: cost.fundingCost,
    netPnLAfterAllCosts: cost.netPnLAfterAllCosts,
    mfe,
    mae,
    failureReason: input.reason,
    source: "MarketSimulator",
    counterparty: "external_virtual_market"
  };
}

export function assertNoVirtualSelfTrade(leftAccountId: string, rightAccountId: string): void {
  if (leftAccountId === rightAccountId) {
    throw new Error("self trading is forbidden");
  }
  throw new Error("A/B cross-account matching is forbidden; use MarketSimulator external virtual market only");
}
