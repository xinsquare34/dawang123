import { DataTable } from "../../components/tables/DataTable.tsx";
import { DEFAULT_SIZING_RULES, compareSizingRules, evaluateSizingRule } from "../../lib/positionSizingLab.ts";

export default function SizingLabPage() {
  const results = compareSizingRules(DEFAULT_SIZING_RULES.map((rule) => evaluateSizingRule({ rule, currentRegime: "range" })));
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Position Sizing Lab</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">virtual risk only</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Rule", "Net Return", "Max Drawdown", "Breaches", "Verdict"]}
          rows={results.map((result) => [result.ruleId, result.netReturn.toFixed(4), result.maxDrawdown.toFixed(4), result.riskBudgetBreaches.join(",") || "none", result.verdict])}
        />
      </section>
    </>
  );
}
