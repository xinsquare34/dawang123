import type { HedgeBook, MarketRegime, PerformanceReport } from "./types.ts";

export interface RiskPanelReport {
  fakeBreakoutRisk: "low" | "medium" | "high";
  liquidityRisk: "low" | "medium" | "high";
  slippageRisk: "low" | "medium" | "high";
  rebateDependencyRisk: "low" | "medium" | "high";
  overfitRisk: "low" | "medium" | "high";
  drawdownRisk: "low" | "medium" | "high";
  blocked: boolean;
  reasons: string[];
}

export function buildRiskPanel(input: { regime: MarketRegime; report: PerformanceReport; hedgeBook: HedgeBook; overfitWarning: boolean }): RiskPanelReport {
  const reasons: string[] = [];
  const fakeBreakoutRisk = input.regime.riskFlags.includes("fake_breakout_risk") ? "high" : input.regime.currentRegime === "breakout" ? "medium" : "low";
  const liquidityRisk = input.regime.currentRegime === "low_liquidity" ? "high" : input.regime.riskFlags.includes("low_liquidity") ? "medium" : "low";
  const slippageRisk = input.report.netReturnAfterSlippage < input.report.netReturnAfterRebate * 0.5 ? "high" : input.report.feePnLShare > 0.4 ? "medium" : "low";
  const rebateDependencyRisk = input.report.rebateDependencyScore > 0.5 ? "high" : input.report.rebateDependencyScore > 0.25 ? "medium" : "low";
  const overfitRisk = input.overfitWarning ? "high" : input.report.tradeCount < 50 ? "medium" : "low";
  const drawdownRisk = input.report.maxDrawdown > 0.2 ? "high" : input.report.maxDrawdown > 0.1 ? "medium" : "low";
  for (const [label, risk] of [
    ["fakeBreakoutRisk", fakeBreakoutRisk],
    ["liquidityRisk", liquidityRisk],
    ["slippageRisk", slippageRisk],
    ["rebateDependencyRisk", rebateDependencyRisk],
    ["overfitRisk", overfitRisk],
    ["drawdownRisk", drawdownRisk]
  ] as const) {
    if (risk === "high") reasons.push(`${label} is high`);
  }
  if (input.hedgeBook.riskState !== "normal") reasons.push(`hedge risk state ${input.hedgeBook.riskState}`);
  return {
    fakeBreakoutRisk,
    liquidityRisk,
    slippageRisk,
    rebateDependencyRisk,
    overfitRisk,
    drawdownRisk,
    blocked: reasons.length > 0,
    reasons
  };
}
