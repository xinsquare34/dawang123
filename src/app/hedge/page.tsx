import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { mockHedgeReport } from "../../lib/mockData.ts";

function pct(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

export default function HedgeBookPage() {
  const book = mockHedgeReport.hedgeBook;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Hedge Book</h2>
          <p>Account A is long-bias virtual; Account B is short-bias virtual; fills come only from MarketSimulator</p>
        </div>
        <span className={`badge ${book.riskState === "normal" ? "good" : "bad"}`}>{book.riskState}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Gross Exposure" value={book.grossExposure.toFixed(2)} />
        <MetricCard label="Net Exposure" value={book.netExposure.toFixed(2)} />
        <MetricCard label="Hedge Ratio" value={Number.isFinite(book.hedgeRatio) ? book.hedgeRatio : "inf"} />
        <MetricCard label="Hedge Effectiveness" value={pct(book.hedgeEffectiveness)} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Ledger Field", "Value", "Risk Note"]}
          rows={[
            ["longExposure", book.longExposure.toFixed(4), "Account A side only"],
            ["shortExposure", book.shortExposure.toFixed(4), "Account B side only"],
            ["feePnL", book.feePnL.toFixed(4), "negative cost impact"],
            ["rebatePnL", book.rebatePnL.toFixed(4), "cost reduction, not edge"],
            ["netPnLAfterAllCosts", book.netPnLAfterAllCosts.toFixed(4), "final audited value"],
            ["rebateDependencyScore", pct(book.rebateDependencyScore), book.rebateDependencyScore > 0.5 ? "reject_for_live" : "continue_validation"]
          ]}
        />
      </section>
    </>
  );
}
