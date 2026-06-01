import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { getDatasetRegistry, loadDatasetBars } from "../../lib/datasetRegistry.ts";
import { labelRegimeSegments } from "../../lib/regimeDatasetLabeler.ts";

export default function RegimePage() {
  const datasets = getDatasetRegistry();
  const first = datasets[0]!;
  const report = labelRegimeSegments({ datasetId: first.id, rows: loadDatasetBars(first.id), windowSize: 120, stepSize: 60 });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Regime Labels</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${report.warnings.length > 0 ? "warn" : "good"}`}>{report.warnings.length > 0 ? "diversity warning" : "coverage ready"}</span>
      </div>
      <div className="grid cols-3">
        <MetricCard label="Dataset" value={first.id} />
        <MetricCard label="Segments" value={report.segments.length} />
        <MetricCard label="Warnings" value={report.warnings.length} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Segment", "Start", "End", "Regime", "Confidence"]}
          rows={report.segments.map((segment) => [
            segment.segmentId,
            segment.startIndex,
            segment.endIndex,
            segment.regime,
            `${(segment.confidence * 100).toFixed(1)}%`
          ])}
        />
      </section>
    </>
  );
}
