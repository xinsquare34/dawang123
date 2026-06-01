export interface RiskBudget {
  budgetId: string;
  scope: "strategy" | "portfolio" | "regime" | "dataset";
  maxVirtualRiskPct: number;
  maxDrawdownPct: number;
  maxDailyLossPct: number;
  maxConsecutiveLosses: number;
  maxGrossExposurePct: number;
  maxNetExposurePct: number;
  allowedRegimes: string[];
  blockedRegimes: string[];
  notes: string[];
}

export interface RiskBudgetCheck {
  budgetId: string;
  targetId: string;
  breaches: string[];
  breachCount: number;
  severity: "low" | "medium" | "high";
  verdict: "pass" | "warning" | "blocked";
}

export function createRiskBudget(input: Partial<RiskBudget> & { budgetId: string; scope: RiskBudget["scope"] }): RiskBudget {
  return {
    budgetId: input.budgetId,
    scope: input.scope,
    maxVirtualRiskPct: input.maxVirtualRiskPct ?? 0.02,
    maxDrawdownPct: input.maxDrawdownPct ?? (input.scope === "portfolio" ? 0.25 : 0.2),
    maxDailyLossPct: input.maxDailyLossPct ?? 0.03,
    maxConsecutiveLosses: input.maxConsecutiveLosses ?? 5,
    maxGrossExposurePct: input.maxGrossExposurePct ?? 2,
    maxNetExposurePct: input.maxNetExposurePct ?? 0.2,
    allowedRegimes: input.allowedRegimes ?? ["trend_up", "trend_down", "range"],
    blockedRegimes: input.blockedRegimes ?? ["panic", "panic_drop", "low_liquidity", "low_liquidity_proxy"],
    notes: input.notes ?? ["virtual research budget only; no live authorization"]
  };
}

function checkMetrics(input: {
  budget: RiskBudget;
  targetId: string;
  maxDrawdown: number;
  dailyLoss: number;
  consecutiveLosses: number;
  grossExposure: number;
  netExposure: number;
  regime?: string;
}): RiskBudgetCheck {
  const breaches: string[] = [];
  if (input.maxDrawdown > input.budget.maxDrawdownPct) breaches.push("max_drawdown_breach");
  if (input.dailyLoss > input.budget.maxDailyLossPct) breaches.push("daily_loss_breach");
  if (input.consecutiveLosses > input.budget.maxConsecutiveLosses) breaches.push("consecutive_losses_breach");
  if (input.grossExposure > input.budget.maxGrossExposurePct) breaches.push("gross_exposure_breach");
  if (input.netExposure > input.budget.maxNetExposurePct) breaches.push("net_exposure_breach");
  if (input.regime && input.budget.blockedRegimes.includes(input.regime)) breaches.push("blocked_regime_breach");
  const severity = breaches.includes("blocked_regime_breach") || breaches.length >= 3 ? "high" : breaches.length > 0 ? "medium" : "low";
  return {
    budgetId: input.budget.budgetId,
    targetId: input.targetId,
    breaches,
    breachCount: breaches.length,
    severity,
    verdict: severity === "high" ? "blocked" : severity === "medium" ? "warning" : "pass"
  };
}

export function checkStrategyAgainstBudget(input: Parameters<typeof checkMetrics>[0]): RiskBudgetCheck {
  return checkMetrics(input);
}

export function checkPortfolioAgainstBudget(input: Parameters<typeof checkMetrics>[0]): RiskBudgetCheck {
  return checkMetrics(input);
}

export function checkRegimeBudget(input: { budget: RiskBudget; targetId: string; regime: string }): RiskBudgetCheck {
  return checkMetrics({ budget: input.budget, targetId: input.targetId, regime: input.regime, maxDrawdown: 0, dailyLoss: 0, consecutiveLosses: 0, grossExposure: 0, netExposure: 0 });
}

export function summarizeBudgetBreaches(checks: RiskBudgetCheck[]): { totalBreaches: number; blockedCount: number; warningCount: number } {
  return {
    totalBreaches: checks.reduce((sum, check) => sum + check.breachCount, 0),
    blockedCount: checks.filter((check) => check.verdict === "blocked").length,
    warningCount: checks.filter((check) => check.verdict === "warning").length
  };
}
