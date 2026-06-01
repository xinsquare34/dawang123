import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { RiskBadge } from "../../components/risk/RiskBadge.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildRiskPanel } from "../../lib/risk.ts";
import { detectMarketRegime } from "../../lib/regime.ts";
import { computeIndicators } from "../../lib/indicators.ts";
import { mockBacktestReport, mockBars, mockScanResult } from "../../lib/mockData.ts";
import { runRebateSensitivity } from "../../lib/rebateSensitivity.ts";
import { runSlippageSensitivity } from "../../lib/slippageSensitivity.ts";

export default function RiskPanelPage() {
  const indicators = computeIndicators(mockBars);
  const regime = detectMarketRegime(mockBars, indicators);
  const risk = buildRiskPanel({
    regime,
    report: mockBacktestReport,
    hedgeBook: mockBacktestReport.hedgeBook,
    overfitWarning: mockScanResult.ledger.overfitWarning
  });
  const slippage = runSlippageSensitivity({ rows: mockBars, baseBacktestConfig: { strategyId: "trend_momentum", dataSource: "mock" } });
  const rebate = runRebateSensitivity({ rows: mockBars, baseBacktestConfig: { strategyId: "trend_momentum", dataSource: "mock" } });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Risk Panel</h2>
          <p>Risk gates block fake breakout, liquidity, slippage, rebate dependency, overfit, and drawdown risk</p>
        </div>
        <span className={`badge ${risk.blocked ? "bad" : "good"}`}>{risk.blocked ? "blocked" : "clear"}</span>
      </div>
      <div className="grid cols-3">
        <MetricCard label="Current Regime" value={regime.currentRegime} sub={regime.reason} />
        <MetricCard label="Confidence" value={`${(regime.confidence * 100).toFixed(1)}%`} />
        <MetricCard label="Backtest Verdict" value={mockBacktestReport.verdict} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Risk", "Level", "Policy"]}
          rows={[
            ["fakeBreakoutRisk", risk.fakeBreakoutRisk, "BreakoutQualityFilter required"],
            ["liquidityRisk", risk.liquidityRisk, "low_liquidity blocks hedge capture"],
            ["slippageRisk", risk.slippageRisk, "net after slippage must remain positive"],
            ["rebateDependencyRisk", risk.rebateDependencyRisk, "rebate-led outcomes rejected"],
            ["overfitRisk", risk.overfitRisk, "MultipleTestingLedger and OOS required"],
            ["drawdownRisk", risk.drawdownRisk, "maxDrawdown above 20% rejected"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Sensitivity", "Key Result", "Verdict"]}
          rows={[
            ["slippage", slippage.breakEvenSlippage === null ? "no break-even in grid" : `${(slippage.breakEvenSlippage * 100).toFixed(3)}%`, slippage.verdict],
            ["rebate", rebate.rebateBreakEvenPoint === null ? "no positive point in grid" : `${(rebate.rebateBreakEvenPoint * 100).toFixed(0)}%`, rebate.verdict],
            ["overfit", String(mockScanResult.ledger.overfitWarning), mockScanResult.ledger.overfitWarning ? "warning" : "clear"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <div className="status-row">
          <span>Fake Breakout</span>
          <RiskBadge value={risk.fakeBreakoutRisk} />
        </div>
        <div className="status-row">
          <span>Rebate Dependency</span>
          <RiskBadge value={risk.rebateDependencyRisk} />
        </div>
      </section>
    </>
  );
}
