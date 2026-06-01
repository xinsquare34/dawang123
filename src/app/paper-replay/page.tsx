import { DataTable } from "../../components/tables/DataTable.tsx";
import { runReplayToEnd } from "../../lib/paperReplayClock.ts";

const rows = Array.from({ length: 45 }, (_, index) => ({
  timestamp: 1_700_000_000_000 + index * 300_000,
  open: 100 + index * 0.05,
  high: 101 + index * 0.05,
  low: 99 + index * 0.05,
  close: 100 + index * 0.04 + (index % 17 === 0 ? -1.5 : 0.1),
  volume: 1000 + index,
  symbol: "SYNTHETIC_PREVIEW",
  timeframe: "5m"
}));

export default function PaperReplayClockPage() {
  const result = runReplayToEnd({
    datasetId: "synthetic_preview_only",
    rows,
    startIndex: 0,
    endIndex: rows.length - 1,
    speedMode: "instant",
    strategyCandidateId: "candidate_preview",
    initialVirtualBalance: 10000,
    costScenario: "normal_cost",
    recordSignals: false,
    recordFailures: false
  });
  const artifactSummary = { signalCount: result.signals.length, failureCount: result.failureMemories.length, tradeCount: result.tradeJournal.length, hashVerified: false, verdict: "preview_not_saved" };
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Paper Replay Clock</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{result.verdict}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Replay", "Rows", "Signals", "Failures", "Backtest Comparator"]}
          rows={[[result.replayId, result.replaySeries.length, result.signals.length, result.failureMemories.length, result.backtestComparison.verdict]]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Artifact Status", "Signal Count", "Failure Count", "Boundary"]} rows={[[artifactSummary.verdict, artifactSummary.signalCount, artifactSummary.failureCount, "paper replay is not live"]]} />
      </section>
    </>
  );
}
