import { DataTable } from "../../components/tables/DataTable.tsx";
import { compareExecutionScenarios, computeExecutionFragilityScore, simulateExecutionScenarios } from "../../lib/executionQualitySimulator.ts";

export default function ExecutionSimPage() {
  const results = simulateExecutionScenarios({ grossPnL: 50, notional: 10000 });
  const comparison = compareExecutionScenarios(results);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Execution Quality Simulation</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{comparison.verdict}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Scenario", "Net After Execution", "Fill Quality", "Verdict"]}
          rows={results.map((result) => [result.scenarioId, result.netPnLAfterExecution.toFixed(2), result.fillQualityScore.toFixed(1), result.verdict])}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Fragility Score", "Boundary"]} rows={[[computeExecutionFragilityScore(results), "simulation only; no execution instruction"]]} />
      </section>
    </>
  );
}
