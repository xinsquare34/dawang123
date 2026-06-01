import { DataTable } from "../../components/tables/DataTable.tsx";
import { checkStrategyAgainstBudget, createRiskBudget } from "../../lib/riskBudgetEngine.ts";

export default function RiskBudgetPage() {
  const budget = createRiskBudget({ budgetId: "default_strategy_budget", scope: "strategy" });
  const check = checkStrategyAgainstBudget({ budget, targetId: "trend_momentum_v1", maxDrawdown: 0.1, dailyLoss: 0.01, consecutiveLosses: 2, grossExposure: 1, netExposure: 0.1 });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Risk Budget Engine</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{check.verdict}</span>
      </div>
      <section className="card">
        <DataTable headers={["Budget", "Target", "Breaches", "Boundary"]} rows={[[check.budgetId, check.targetId, check.breachCount, "virtual risk budget only"]]} />
      </section>
    </>
  );
}
