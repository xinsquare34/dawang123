export interface RegimePerformanceInput {
  regime: string;
  tradeCount: number;
  netReturnAfterCost: number;
  maxDrawdown: number;
  winRate: number;
  expectancy: number;
  tcaVerdict: string;
}

export interface RegimePerformanceResult extends RegimePerformanceInput {
  recommendation: "allowed_for_research" | "observe_only" | "blocked";
}

export interface CrossRegimePerformanceReport {
  strategyName: string;
  regimes: string[];
  performanceByRegime: RegimePerformanceResult[];
  bestRegimes: string[];
  worstRegimes: string[];
  blockedRegimes: string[];
  regimeOverfitWarnings: string[];
  verdict: "pass" | "observe_only" | "needs_more_data" | "reject";
}

const HIGH_RISK_REGIMES = new Set(["panic", "panic_drop", "low_liquidity", "low_liquidity_proxy", "failed_breakout"]);

export function auditCrossRegimePerformance(input: {
  strategyName: string;
  performances: RegimePerformanceInput[];
}): CrossRegimePerformanceReport {
  const performanceByRegime = input.performances.map((item): RegimePerformanceResult => {
    const highRisk = HIGH_RISK_REGIMES.has(item.regime);
    const poor = item.netReturnAfterCost <= 0 || item.maxDrawdown > 0.2 || item.tcaVerdict === "reject";
    return {
      ...item,
      recommendation: highRisk && poor ? "blocked" : poor ? "observe_only" : "allowed_for_research"
    };
  });
  const sorted = [...performanceByRegime].sort((a, b) => b.netReturnAfterCost - a.netReturnAfterCost);
  const bestRegimes = sorted.slice(0, 2).filter((item) => item.netReturnAfterCost > 0).map((item) => item.regime);
  const worstRegimes = sorted.slice(-2).filter((item) => item.netReturnAfterCost <= 0).map((item) => item.regime);
  const blockedRegimes = performanceByRegime.filter((item) => item.recommendation === "blocked").map((item) => item.regime);
  const regimeOverfitWarnings: string[] = [];
  if (performanceByRegime.length < 3) regimeOverfitWarnings.push("insufficient_regime_coverage");
  if (bestRegimes.length === 1 && performanceByRegime.filter((item) => item.netReturnAfterCost > 0).length === 1) regimeOverfitWarnings.push("regime_specific_edge_only");
  const verdict =
    performanceByRegime.length === 0 || regimeOverfitWarnings.includes("insufficient_regime_coverage") ? "needs_more_data"
      : blockedRegimes.length > 0 ? "reject"
        : worstRegimes.length > 0 ? "observe_only"
          : "pass";
  return {
    strategyName: input.strategyName,
    regimes: performanceByRegime.map((item) => item.regime),
    performanceByRegime,
    bestRegimes,
    worstRegimes,
    blockedRegimes,
    regimeOverfitWarnings,
    verdict
  };
}
