export interface FundingInput {
  notional: number;
  fundingRate: number;
  holdingBars: number;
  barsPerFundingPeriod: number;
}

export function calculateFundingCost(input: FundingInput): number {
  if (input.notional < 0) throw new Error("notional must be non-negative");
  if (input.barsPerFundingPeriod <= 0) throw new Error("barsPerFundingPeriod must be positive");
  const holdingPeriodFactor = input.holdingBars / input.barsPerFundingPeriod;
  return Math.round(input.notional * input.fundingRate * holdingPeriodFactor * 1e8) / 1e8;
}
