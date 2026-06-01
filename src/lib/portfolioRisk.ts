import type { HedgeBook, PerformanceReport } from "./types.ts";

export interface PortfolioRiskLimits {
  maxGrossExposurePct: number;
  maxNetExposurePct: number;
  maxDrawdownPct: number;
  maxDailyLossPct: number;
  maxConsecutiveLosses: number;
  hedgeRatioMin: number;
  hedgeRatioMax: number;
}

export interface PortfolioRiskReport {
  grossExposure: number;
  netExposure: number;
  longExposure: number;
  shortExposure: number;
  hedgeRatio: number;
  maxDrawdown: number;
  maxDailyLoss: number;
  maxConsecutiveLosses: number;
  exposureBreachCount: number;
  drawdownBreachCount: number;
  hedgeFailureCount: number;
  riskVerdict: "pass" | "observe_only" | "reject";
  breachReasons: string[];
}

export const DEFAULT_PORTFOLIO_RISK_LIMITS: PortfolioRiskLimits = {
  maxGrossExposurePct: 2,
  maxNetExposurePct: 0.2,
  maxDrawdownPct: 0.2,
  maxDailyLossPct: 0.03,
  maxConsecutiveLosses: 5,
  hedgeRatioMin: 0.8,
  hedgeRatioMax: 1.2
};

function maxDailyLossFromEquity(equityCurve: number[]): number {
  let maxLoss = 0;
  for (let index = 1; index < equityCurve.length; index += 1) {
    const previous = equityCurve[index - 1] ?? 0;
    const current = equityCurve[index] ?? previous;
    if (previous > 0) maxLoss = Math.max(maxLoss, (previous - current) / previous);
  }
  return maxLoss;
}

export function evaluatePortfolioRisk(input: {
  report: PerformanceReport;
  hedgeBook?: HedgeBook;
  initialEquity?: number;
  limits?: PortfolioRiskLimits;
}): PortfolioRiskReport {
  const limits = input.limits ?? DEFAULT_PORTFOLIO_RISK_LIMITS;
  const hedge = input.hedgeBook ?? input.report.hedgeBook;
  const initialEquity = input.initialEquity ?? input.report.equityCurve[0] ?? 1;
  const breachReasons: string[] = [];
  let exposureBreachCount = 0;
  let drawdownBreachCount = 0;
  let hedgeFailureCount = hedge.riskState === "hedge_failure" ? 1 : 0;
  if (hedge.grossExposure > initialEquity * limits.maxGrossExposurePct) {
    exposureBreachCount += 1;
    breachReasons.push("gross_exposure_breach");
  }
  if (hedge.grossExposure > 0 && hedge.netExposure / hedge.grossExposure > limits.maxNetExposurePct) {
    exposureBreachCount += 1;
    breachReasons.push("net_exposure_breach");
  }
  if (hedge.hedgeRatio < limits.hedgeRatioMin || hedge.hedgeRatio > limits.hedgeRatioMax) {
    exposureBreachCount += 1;
    breachReasons.push("hedge_ratio_breach");
  }
  if (input.report.maxDrawdown > limits.maxDrawdownPct) {
    drawdownBreachCount += 1;
    breachReasons.push("drawdown_breach");
  }
  const maxDailyLoss = maxDailyLossFromEquity(input.report.equityCurve);
  if (maxDailyLoss > limits.maxDailyLossPct) {
    drawdownBreachCount += 1;
    breachReasons.push("daily_loss_breach");
  }
  if (input.report.maxConsecutiveLosses > limits.maxConsecutiveLosses) {
    drawdownBreachCount += 1;
    breachReasons.push("consecutive_losses_breach");
  }
  if (hedgeFailureCount > 0) breachReasons.push("hedge_failure");
  const riskVerdict = hedgeFailureCount > 0 || exposureBreachCount + drawdownBreachCount > 2 ? "reject" : exposureBreachCount + drawdownBreachCount > 0 ? "observe_only" : "pass";
  return {
    grossExposure: hedge.grossExposure,
    netExposure: hedge.netExposure,
    longExposure: hedge.longExposure,
    shortExposure: hedge.shortExposure,
    hedgeRatio: hedge.hedgeRatio,
    maxDrawdown: input.report.maxDrawdown,
    maxDailyLoss,
    maxConsecutiveLosses: input.report.maxConsecutiveLosses,
    exposureBreachCount,
    drawdownBreachCount,
    hedgeFailureCount,
    riskVerdict,
    breachReasons
  };
}
