import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { runAdvancedCostScenarios } from "../../lib/advancedCostModel.ts";
import { mockBacktestReport } from "../../lib/mockData.ts";
import { generateTCAReport } from "../../lib/tca.ts";

export default function TCAPage() {
  const tca = generateTCAReport({ report: mockBacktestReport });
  const notional = mockBacktestReport.tradeJournal.reduce((sum, trade) => sum + trade.entryPrice * trade.quantity, 0) || 1;
  const scenarios = runAdvancedCostScenarios({ grossPnL: mockBacktestReport.grossPnL, notional });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Transaction Cost Analysis</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${tca.verdict === "pass" ? "good" : "warn"}`}>{tca.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Total Cost" value={tca.totalCost.toFixed(4)} />
        <MetricCard label="Net After Cost" value={tca.netPnLAfterTotalCost.toFixed(4)} />
        <MetricCard label="Cost Fragility" value={tca.costFragility} />
        <MetricCard label="Scenario Verdict" value={scenarios.verdict} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Scenario", "Net PnL", "Total Cost", "Survives", "Verdict"]}
          rows={scenarios.results.map((result) => [result.scenarioName, result.netPnL.toFixed(4), result.totalCost.toFixed(4), String(result.survives), result.verdict])}
        />
      </section>
    </>
  );
}
