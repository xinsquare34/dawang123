import { DataTable } from "../../components/tables/DataTable.tsx";
import { mockBacktestReport, mockBars } from "../../lib/mockData.ts";
import { buildReplaySeries } from "../../lib/replaySeries.ts";

export default function PaperReplayPage() {
  const replay = buildReplaySeries(mockBars, mockBacktestReport);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Paper Replay</h2>
          <p>Replay records are simulated observations with entry/exit, stop, take-profit, MFE, MAE, and failure reason</p>
        </div>
        <span className="badge good">paper only</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Timestamp", "Close", "Equity", "Drawdown", "Position", "Virtual Account", "Event", "Reason"]}
          rows={replay.slice(0, 16).map((point) => [
            new Date(point.timestamp).toISOString(),
            point.close.toFixed(4),
            point.equity.toFixed(4),
            `${(point.drawdown * 100).toFixed(2)}%`,
            point.positionSide,
            point.virtualAccount,
            point.eventType,
            point.reason
          ])}
        />
      </section>
    </>
  );
}
