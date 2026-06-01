import { DataTable } from "../../components/tables/DataTable.tsx";
import { createStrategyPortfolio, generatePortfolioReport } from "../../lib/strategyPortfolioLab.ts";

export default function PortfolioLabPage() {
  const portfolio = createStrategyPortfolio({ name: "Research Portfolio", strategyVersions: ["trend_momentum_v1", "mean_reversion_v1"] });
  const report = generatePortfolioReport(portfolio, { trend_momentum_v1: [1, -0.5, 0.8], mean_reversion_v1: [0.4, -0.2, 0.2] });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Strategy Portfolio Lab</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{report.verdict}</span>
      </div>
      <section className="card">
        <DataTable headers={["Strategies", "Diversification", "Simultaneous Losses", "Concentration"]} rows={[[report.strategyCount, report.diversificationScore, report.simultaneousLossEvents, report.concentrationRisk]]} />
      </section>
    </>
  );
}
