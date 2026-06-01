import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { runDualAccountReplayToEnd } from "../../lib/dualAccountPaperReplay.ts";
import { buildDualAccountReplayIndex } from "../../lib/dualAccountReplayIndex.ts";
import { existsSync, readFileSync } from "node:fs";

export default function DualAccountReplayPage() {
  const rows = Array.from({ length: 8 }, (_, index) => ({
    timestamp: index,
    open: 100 + index,
    high: 101 + index,
    low: 99 + index,
    close: 100 + index * 0.5,
    volume: 1000,
    symbol: "BTCUSDT",
    timeframe: "5m"
  }));
  const replay = runDualAccountReplayToEnd({ rows, datasetVersionId: "ui_demo", maxCycles: 4 });
  const replayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays");
  const repairedReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_repaired");
  const v3ReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_v3");
  const noTradeAudit = existsSync("k线数据分析/indexes/no_trade_opportunity_audit.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/no_trade_opportunity_audit.json", "utf8")) as { verdict?: string; noTradeRate?: number }
    : null;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Dual Account Replay</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge warn">{replay.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Combined Equity" value={replay.combinedEquityCurve.at(-1)?.toFixed(2) ?? "n/a"} sub="Account A + Account B" />
        <MetricCard label="HedgeCycles" value={replay.hedgeCycleJournal.length} sub="simulated only" />
        <MetricCard label="Combined Drawdown" value={replay.combinedDrawdown.toFixed(4)} sub="portfolio-level" />
        <MetricCard label="Rebate Audit" value={replay.dualAccountRebateAudit.verdict} sub={replay.dualAccountRebateAudit.dependencyLevel} />
        <MetricCard label="Batch Replays" value={replayIndex.replayCount} sub={replayIndex.verdict} />
        <MetricCard label="Repaired Replays" value={repairedReplayIndex.replayCount} sub={repairedReplayIndex.verdict} />
        <MetricCard label="V3 Replays" value={v3ReplayIndex.replayCount} sub={v3ReplayIndex.verdict} />
        <MetricCard label="No-Trade Audit" value={noTradeAudit?.verdict ?? "not_run"} sub={noTradeAudit?.noTradeRate !== undefined ? `${(noTradeAudit.noTradeRate * 100).toFixed(1)}% no-trade` : "awaiting v3 replay"} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Cycle", "Hedge Ratio", "Net Exposure", "Cycle Net", "Verdict"]}
          rows={replay.hedgeCycleJournal.map((cycle) => [cycle.cycleId, cycle.hedgeRatio.toFixed(3), cycle.netExposure.toFixed(4), cycle.hedgeCycleNetPnl.toFixed(4), cycle.cycleVerdict])}
        />
      </section>
    </>
  );
}
