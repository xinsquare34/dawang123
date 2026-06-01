export interface SizingRule {
  sizingRuleId: string;
  name: string;
  baseRiskPct: number;
  volatilityAdjustment: number;
  drawdownAdjustment: number;
  losingStreakAdjustment: number;
  regimeAdjustment: Record<string, number>;
  rebateDependencyAdjustment: number;
  maxPositionPct: number;
  version: string;
}

export interface PositionSizingResult {
  ruleId: string;
  netReturn: number;
  maxDrawdown: number;
  maxDailyLoss: number;
  maxConsecutiveLosses: number;
  positionSizeDistribution: number[];
  riskBudgetBreaches: string[];
  verdict: "pass" | "warning" | "blocked";
}

export const DEFAULT_SIZING_RULES: SizingRule[] = [
  { sizingRuleId: "fixed_fractional_0_25pct", name: "Fixed fractional 0.25pct", baseRiskPct: 0.0025, volatilityAdjustment: 1, drawdownAdjustment: 1, losingStreakAdjustment: 1, regimeAdjustment: {}, rebateDependencyAdjustment: 1, maxPositionPct: 0.25, version: "1.0.0" },
  { sizingRuleId: "fixed_fractional_0_50pct", name: "Fixed fractional 0.50pct", baseRiskPct: 0.005, volatilityAdjustment: 1, drawdownAdjustment: 1, losingStreakAdjustment: 1, regimeAdjustment: {}, rebateDependencyAdjustment: 1, maxPositionPct: 0.35, version: "1.0.0" },
  { sizingRuleId: "volatility_scaled", name: "Volatility scaled", baseRiskPct: 0.004, volatilityAdjustment: 0.65, drawdownAdjustment: 1, losingStreakAdjustment: 1, regimeAdjustment: { high_volatility: 0.55, panic: 0 }, rebateDependencyAdjustment: 1, maxPositionPct: 0.28, version: "1.0.0" },
  { sizingRuleId: "drawdown_reduction", name: "Drawdown reduction", baseRiskPct: 0.004, volatilityAdjustment: 1, drawdownAdjustment: 0.6, losingStreakAdjustment: 1, regimeAdjustment: {}, rebateDependencyAdjustment: 1, maxPositionPct: 0.25, version: "1.0.0" },
  { sizingRuleId: "losing_streak_cooldown", name: "Losing streak cooldown", baseRiskPct: 0.004, volatilityAdjustment: 1, drawdownAdjustment: 1, losingStreakAdjustment: 0.5, regimeAdjustment: {}, rebateDependencyAdjustment: 1, maxPositionPct: 0.22, version: "1.0.0" },
  { sizingRuleId: "regime_risk_adjusted", name: "Regime risk adjusted", baseRiskPct: 0.004, volatilityAdjustment: 0.8, drawdownAdjustment: 0.8, losingStreakAdjustment: 0.7, regimeAdjustment: { panic: 0, low_liquidity: 0, high_volatility: 0.6, range: 0.85 }, rebateDependencyAdjustment: 0.5, maxPositionPct: 0.2, version: "1.0.0" }
];

export function evaluateSizingRule(input: {
  rule: SizingRule;
  baseNetReturn?: number;
  maxDrawdown?: number;
  maxDailyLoss?: number;
  maxConsecutiveLosses?: number;
  currentRegime?: string;
  rebateDependencyScore?: number;
}): PositionSizingResult {
  const maxConsecutiveLosses = input.maxConsecutiveLosses ?? 2;
  const regimeMultiplier = input.rule.regimeAdjustment[input.currentRegime ?? "unknown"] ?? 1;
  const losingMultiplier = maxConsecutiveLosses >= 3 ? 0 : maxConsecutiveLosses >= 2 ? input.rule.losingStreakAdjustment : 1;
  const rebateMultiplier = (input.rebateDependencyScore ?? 0) > 0.5 ? input.rule.rebateDependencyAdjustment : 1;
  const effectiveRisk = input.rule.baseRiskPct * input.rule.volatilityAdjustment * input.rule.drawdownAdjustment * losingMultiplier * regimeMultiplier * rebateMultiplier;
  const positionSizeDistribution = [effectiveRisk, effectiveRisk * 0.8, effectiveRisk * 1.1].map((value) => Math.min(input.rule.maxPositionPct, Math.max(0, value)));
  const maxDrawdown = (input.maxDrawdown ?? 0.12) * (effectiveRisk / Math.max(0.0001, input.rule.baseRiskPct));
  const maxDailyLoss = (input.maxDailyLoss ?? 0.02) * (effectiveRisk / Math.max(0.0001, input.rule.baseRiskPct));
  const netReturn = (input.baseNetReturn ?? 0.08) * (effectiveRisk / Math.max(0.0001, input.rule.baseRiskPct));
  const riskBudgetBreaches = [
    ...(maxConsecutiveLosses >= 3 ? ["losing_streak_pause_required"] : []),
    ...(input.currentRegime === "panic" || input.currentRegime === "low_liquidity" ? ["blocked_regime"] : []),
    ...(maxDrawdown > 0.2 ? ["max_drawdown_breach"] : []),
    ...(maxDailyLoss > 0.03 ? ["max_daily_loss_breach"] : []),
    ...((input.rebateDependencyScore ?? 0) > 0.5 ? ["rebate_dependency_high"] : [])
  ];
  const verdict: PositionSizingResult["verdict"] = riskBudgetBreaches.includes("blocked_regime") || riskBudgetBreaches.includes("losing_streak_pause_required") ? "blocked" : riskBudgetBreaches.length > 0 ? "warning" : "pass";
  return { ruleId: input.rule.sizingRuleId, netReturn, maxDrawdown, maxDailyLoss, maxConsecutiveLosses, positionSizeDistribution, riskBudgetBreaches, verdict };
}

export function compareSizingRules(results: PositionSizingResult[]): PositionSizingResult[] {
  return [...results].sort((a, b) => {
    const scoreA = a.netReturn - a.maxDrawdown - a.riskBudgetBreaches.length * 0.05;
    const scoreB = b.netReturn - b.maxDrawdown - b.riskBudgetBreaches.length * 0.05;
    return scoreB - scoreA;
  });
}
