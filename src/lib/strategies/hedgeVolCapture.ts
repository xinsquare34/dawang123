import type { HedgeBook, IndicatorFrame, MarketRegime, OHLCVBar } from "../types.ts";

export interface HedgeVolCaptureParams {
  targetHedgeRatio: number;
  minHedgeRatio: number;
  maxHedgeRatio: number;
  maxNetExposurePct: number;
  maxGrossExposurePct: number;
  minExpectedEdgeAfterCost: number;
  comboStopLoss: number;
  comboTakeProfit: number;
  trailingStart: number;
  trailingCallback: number;
}

export const DEFAULT_HEDGE_VOL_CAPTURE_PARAMS: HedgeVolCaptureParams = {
  targetHedgeRatio: 1,
  minHedgeRatio: 0.8,
  maxHedgeRatio: 1.2,
  maxNetExposurePct: 0.2,
  maxGrossExposurePct: 2,
  minExpectedEdgeAfterCost: 0.0015,
  comboStopLoss: 0.015,
  comboTakeProfit: 0.01,
  trailingStart: 0.01,
  trailingCallback: 0.004
};

export interface HedgeVolCaptureDecision {
  action: "simulate_observe" | "blocked";
  hedgeEffectiveness: number;
  netPnLAfterAllCosts: number;
  feePnLShare: number;
  rebateDependencyScore: number;
  verdict: "continue_validation" | "reject";
  reasons: string[];
}

export function evaluateHedgeVolCapture(input: {
  bar: OHLCVBar;
  barIndex: number;
  indicators: IndicatorFrame;
  regime: MarketRegime;
  hedgeBook: HedgeBook;
  params?: Partial<HedgeVolCaptureParams>;
}): HedgeVolCaptureDecision {
  const params = { ...DEFAULT_HEDGE_VOL_CAPTURE_PARAMS, ...input.params };
  const reasons: string[] = [];
  const atrPct = input.indicators.atrPct[input.barIndex] ?? 0;
  const spreadPct = input.bar.spreadPct ?? input.indicators.spreadPct[input.barIndex] ?? 0.0004;
  const estimatedSlippagePct = input.indicators.estimatedSlippagePct[input.barIndex] ?? 0.001;
  const expectedEdgeAfterCost = Math.max(0, Number(atrPct) * 0.45 - spreadPct - estimatedSlippagePct);

  if (Number(atrPct) <= 0.004) reasons.push("ATR percent below volatility capture threshold");
  if (spreadPct >= 0.0005) reasons.push("spread percent too high for short-term hedge simulation");
  if (estimatedSlippagePct >= 0.0008) reasons.push("estimated slippage too high");
  if (input.regime.currentRegime === "panic") reasons.push("panic regime blocks new simulated entries");
  if (input.regime.currentRegime === "low_liquidity") reasons.push("low liquidity blocks hedge volatility capture");
  if (expectedEdgeAfterCost <= params.minExpectedEdgeAfterCost) reasons.push("minimum expected edge after cost not met");
  if (input.hedgeBook.hedgeRatio < params.minHedgeRatio || input.hedgeBook.hedgeRatio > params.maxHedgeRatio) reasons.push("hedge ratio outside target range");
  if (input.hedgeBook.rebateDependencyScore > 0.5) reasons.push("rebate dependency high");
  if (input.hedgeBook.riskState !== "normal") reasons.push(`hedge book risk state ${input.hedgeBook.riskState}`);

  const feePnLShare = Math.abs(input.hedgeBook.feePnL) / Math.max(Math.abs(input.hedgeBook.netPnLAfterAllCosts), 1e-9);
  const verdict = reasons.length > 0 ? "reject" : "continue_validation";

  return {
    action: reasons.length > 0 ? "blocked" : "simulate_observe",
    hedgeEffectiveness: input.hedgeBook.hedgeEffectiveness,
    netPnLAfterAllCosts: input.hedgeBook.netPnLAfterAllCosts,
    feePnLShare,
    rebateDependencyScore: input.hedgeBook.rebateDependencyScore,
    verdict,
    reasons
  };
}
