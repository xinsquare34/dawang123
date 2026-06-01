import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { MiniLineChart } from "../../components/charts/MiniLineChart.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { mockBacktestReport } from "../../lib/mockData.ts";

function pct(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

export default function BacktestReportPage() {
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Backtest Report</h2>
          <p>All results include fee, rebate, slippage, funding, and safety verdicts</p>
        </div>
        <span className={`badge ${mockBacktestReport.verdict === "reject" ? "bad" : "warn"}`}>{mockBacktestReport.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Gross Return" value={pct(mockBacktestReport.grossReturn)} />
        <MetricCard label="Net Return" value={pct(mockBacktestReport.netReturn)} />
        <MetricCard label="Max Drawdown" value={pct(mockBacktestReport.maxDrawdown)} />
        <MetricCard label="Profit Factor" value={Number.isFinite(mockBacktestReport.profitFactor) ? mockBacktestReport.profitFactor.toFixed(2) : "inf"} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <MiniLineChart values={mockBacktestReport.equityCurve} />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Metric", "Value", "Audit"]}
          rows={[
            ["feePaid", mockBacktestReport.tradeJournal.reduce((sum, trade) => sum + trade.feePaid, 0).toFixed(4), "cost model"],
            ["rebateReceived", mockBacktestReport.tradeJournal.reduce((sum, trade) => sum + trade.rebateReceived, 0).toFixed(4), "cost reduction only"],
            ["withoutRebatePnL", mockBacktestReport.withoutRebatePnL.toFixed(4), "edge audit"],
            ["effectiveFee", mockBacktestReport.effectiveFee.toFixed(4), "fee after rebate"],
            ["slippageCost", mockBacktestReport.tradeJournal.reduce((sum, trade) => sum + trade.slippageCost, 0).toFixed(4), "execution realism"],
            ["fundingCost", mockBacktestReport.tradeJournal.reduce((sum, trade) => sum + trade.fundingCost, 0).toFixed(4), "holding cost"],
            ["expectancy", mockBacktestReport.expectancy.toFixed(4), "net after all costs"],
            ["tradeCount", mockBacktestReport.tradeCount, mockBacktestReport.tradeCount < 50 ? "sample_too_small" : "sample_ok"]
          ]}
        />
      </section>
    </>
  );
}
