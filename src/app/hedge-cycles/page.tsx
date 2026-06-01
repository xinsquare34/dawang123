import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { createAccountedHedgeCycle } from "../../lib/dualAccountPnlAccounting.ts";
import { computeHedgeCycleMetrics } from "../../lib/hedgeCycleMetrics.ts";
import { existsSync, readFileSync } from "node:fs";

export default function HedgeCyclesPage() {
  const cycle = createAccountedHedgeCycle({
    symbol: "BTCUSDT",
    timeframe: "5m",
    strategyVersionId: "trend_momentum_v1",
    hedgeIntentId: "demo_hedge_intent",
    long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 102, quantity: 1, feePaid: 0.1, rebateReceived: 0.06, slippageCost: 0.02, fundingCost: 0 },
    short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0.1, rebateReceived: 0.06, slippageCost: 0.02, fundingCost: 0 }
  });
  const metrics = computeHedgeCycleMetrics([cycle]);
  const stability = existsSync("k线数据分析/indexes/hedge_cycle_stability_audit.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/hedge_cycle_stability_audit.json", "utf8")) as { verdict?: string; stabilityScore?: number }
    : null;
  const repairedStability = existsSync("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json", "utf8")) as { verdict?: string; stabilityScore?: number }
    : null;
  const v3Stability = existsSync("k线数据分析/indexes/v3_hedge_cycle_stability_audit.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/v3_hedge_cycle_stability_audit.json", "utf8")) as { verdict?: string; stabilityScore?: number }
    : null;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Hedge Cycles</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">primary unit</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Cycle Count" value={metrics.hedgeCycleCount} sub="closed dual-leg cycles" />
        <MetricCard label="Cycle Net PnL" value={cycle.hedgeCycleNetPnl.toFixed(4)} sub="combined portfolio" />
        <MetricCard label="Win/Loss Ratio" value={metrics.hedgeCycleWinLossRatioNet ?? "n/a"} sub="net cycle metric" />
        <MetricCard label="Expectancy Net" value={metrics.hedgeCycleExpectancyNet.toFixed(4)} sub="not single-leg" />
        <MetricCard label="Batch Stability" value={stability?.verdict ?? "not_run"} sub={stability?.stabilityScore ?? "awaiting batch replay"} />
        <MetricCard label="Repaired Stability" value={repairedStability?.verdict ?? "not_run"} sub={repairedStability?.stabilityScore ?? "awaiting repair replay"} />
        <MetricCard label="V3 Stability" value={v3Stability?.verdict ?? "not_run"} sub={v3Stability?.stabilityScore ?? "low-frequency selector"} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Cycle", "Long Net", "Short Net", "Cycle Net", "Without Rebate", "Verdict"]}
          rows={[[cycle.cycleId, cycle.longLeg?.netPnl.toFixed(4) ?? "n/a", cycle.shortLeg?.netPnl.toFixed(4) ?? "n/a", cycle.hedgeCycleNetPnl.toFixed(4), cycle.hedgeCycleNetWithoutRebate.toFixed(4), cycle.cycleVerdict]]}
        />
      </section>
    </>
  );
}
