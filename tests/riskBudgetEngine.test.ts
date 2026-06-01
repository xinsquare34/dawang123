import test from "node:test";
import assert from "node:assert/strict";
import { checkPortfolioAgainstBudget, checkRegimeBudget, checkStrategyAgainstBudget, createRiskBudget, summarizeBudgetBreaches } from "../src/lib/riskBudgetEngine.ts";

test("risk budget creates conservative defaults", () => {
  const budget = createRiskBudget({ budgetId: "b1", scope: "strategy" });
  assert.equal(budget.maxDrawdownPct, 0.2);
  assert.ok(budget.blockedRegimes.includes("panic"));
});

test("risk budget passes clean strategy metrics", () => {
  const budget = createRiskBudget({ budgetId: "b1", scope: "strategy" });
  const check = checkStrategyAgainstBudget({ budget, targetId: "s", maxDrawdown: 0.1, dailyLoss: 0.01, consecutiveLosses: 1, grossExposure: 1, netExposure: 0.1 });
  assert.equal(check.verdict, "pass");
});

test("risk budget warns on moderate breaches", () => {
  const budget = createRiskBudget({ budgetId: "b1", scope: "strategy" });
  const check = checkPortfolioAgainstBudget({ budget, targetId: "p", maxDrawdown: 0.1, dailyLoss: 0.05, consecutiveLosses: 1, grossExposure: 1, netExposure: 0.1 });
  assert.equal(check.verdict, "warning");
});

test("risk budget blocks panic regime", () => {
  const budget = createRiskBudget({ budgetId: "b1", scope: "regime" });
  const check = checkRegimeBudget({ budget, targetId: "s", regime: "panic" });
  assert.equal(check.verdict, "blocked");
});

test("risk budget summarizes breaches", () => {
  const budget = createRiskBudget({ budgetId: "b1", scope: "strategy" });
  const checks = [checkStrategyAgainstBudget({ budget, targetId: "s", maxDrawdown: 0.3, dailyLoss: 0.05, consecutiveLosses: 6, grossExposure: 3, netExposure: 0.3 })];
  assert.equal(summarizeBudgetBreaches(checks).blockedCount, 1);
});
