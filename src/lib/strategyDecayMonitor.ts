export interface DecayMetrics {
  winRate: number;
  expectancy: number;
  maxDrawdown: number;
  tradeFrequency: number;
  avgCost: number;
  avgSlippage: number;
}

export interface StrategyDecayReport {
  strategyName: string;
  strategyVersionId: string;
  referencePeriod: string;
  recentPeriod: string;
  referenceMetrics: DecayMetrics;
  recentMetrics: DecayMetrics;
  winRateChange: number;
  expectancyChange: number;
  drawdownChange: number;
  tradeFrequencyChange: number;
  costIncrease: number;
  slippageIncrease: number;
  decayScore: number;
  decayStatus: "no_decay" | "watch" | "degraded" | "severe_decay";
  reasons: string[];
  requiredActions: string[];
}

function pctChange(reference: number, recent: number): number {
  return reference === 0 ? (recent === 0 ? 0 : 1) : (recent - reference) / Math.abs(reference);
}

export function detectWinRateDecay(reference: DecayMetrics, recent: DecayMetrics): boolean {
  return recent.winRate < reference.winRate - 0.1;
}

export function detectExpectancyDecay(reference: DecayMetrics, recent: DecayMetrics): "none" | "watch" | "degraded" {
  if (recent.expectancy < 0) return "degraded";
  return pctChange(reference.expectancy, recent.expectancy) <= -0.3 ? "watch" : "none";
}

export function detectDrawdownExpansion(reference: DecayMetrics, recent: DecayMetrics): boolean {
  return recent.maxDrawdown > Math.max(0.2, reference.maxDrawdown * 1.5);
}

export function detectTradeFrequencyAnomaly(reference: DecayMetrics, recent: DecayMetrics): boolean {
  return Math.abs(pctChange(reference.tradeFrequency, recent.tradeFrequency)) > 0.75;
}

export function detectCostDrift(reference: DecayMetrics, recent: DecayMetrics): boolean {
  return recent.avgCost > reference.avgCost * 1.5 || recent.avgSlippage > reference.avgSlippage * 1.5;
}

export function compareRecentVsReference(input: {
  strategyName: string;
  strategyVersionId: string;
  referencePeriod: string;
  recentPeriod: string;
  referenceMetrics: DecayMetrics;
  recentMetrics: DecayMetrics;
}): StrategyDecayReport {
  const reasons: string[] = [];
  const expectancyDecay = detectExpectancyDecay(input.referenceMetrics, input.recentMetrics);
  if (detectWinRateDecay(input.referenceMetrics, input.recentMetrics)) reasons.push("win_rate_decay");
  if (expectancyDecay !== "none") reasons.push(`expectancy_${expectancyDecay}`);
  if (detectDrawdownExpansion(input.referenceMetrics, input.recentMetrics)) reasons.push("drawdown_expansion");
  if (detectTradeFrequencyAnomaly(input.referenceMetrics, input.recentMetrics)) reasons.push("trade_frequency_anomaly");
  if (detectCostDrift(input.referenceMetrics, input.recentMetrics)) reasons.push("cost_or_slippage_drift");
  const severe = input.recentMetrics.maxDrawdown > 0.3 || reasons.includes("drawdown_expansion") && expectancyDecay === "degraded";
  const decayStatus = severe ? "severe_decay" : expectancyDecay === "degraded" ? "degraded" : reasons.length > 0 ? "watch" : "no_decay";
  const decayScore = Math.max(0, Math.min(100, reasons.length * 20 + (severe ? 30 : 0)));
  return {
    strategyName: input.strategyName,
    strategyVersionId: input.strategyVersionId,
    referencePeriod: input.referencePeriod,
    recentPeriod: input.recentPeriod,
    referenceMetrics: input.referenceMetrics,
    recentMetrics: input.recentMetrics,
    winRateChange: input.recentMetrics.winRate - input.referenceMetrics.winRate,
    expectancyChange: input.recentMetrics.expectancy - input.referenceMetrics.expectancy,
    drawdownChange: input.recentMetrics.maxDrawdown - input.referenceMetrics.maxDrawdown,
    tradeFrequencyChange: input.recentMetrics.tradeFrequency - input.referenceMetrics.tradeFrequency,
    costIncrease: input.recentMetrics.avgCost - input.referenceMetrics.avgCost,
    slippageIncrease: input.recentMetrics.avgSlippage - input.referenceMetrics.avgSlippage,
    decayScore,
    decayStatus,
    reasons,
    requiredActions: decayStatus === "no_decay" ? ["continue monitoring"] : ["human review required", "rerun walk-forward and execution simulation"]
  };
}

export function summarizeDecay(report: StrategyDecayReport): string {
  return `${report.strategyName}@${report.strategyVersionId}: ${report.decayStatus}; reasons=${report.reasons.join(",") || "none"}`;
}
