import { DataTable } from "../../components/tables/DataTable.tsx";
import { compareRecentVsReference } from "../../lib/strategyDecayMonitor.ts";

export default function DecayPage() {
  const report = compareRecentVsReference({
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum_v1",
    referencePeriod: "reference",
    recentPeriod: "recent",
    referenceMetrics: { winRate: 0.55, expectancy: 0.01, maxDrawdown: 0.1, tradeFrequency: 10, avgCost: 0.001, avgSlippage: 0.001 },
    recentMetrics: { winRate: 0.5, expectancy: 0.007, maxDrawdown: 0.12, tradeFrequency: 12, avgCost: 0.0012, avgSlippage: 0.0012 }
  });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Strategy Decay Monitor</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{report.decayStatus}</span>
      </div>
      <section className="card">
        <DataTable headers={["Metric", "Value", "Reason"]} rows={[
          ["decayScore", report.decayScore, report.reasons.join(",") || "none"],
          ["expectancyChange", report.expectancyChange, "review only"],
          ["drawdownChange", report.drawdownChange, "no automatic action"]
        ]} />
      </section>
    </>
  );
}
