import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildUserOfflineDataCatalog } from "../../lib/userOfflineDataCatalog.ts";

export default function UserOfflineCatalogPage() {
  const catalog = buildUserOfflineDataCatalog();
  const rows = catalog.datasets.length === 0
    ? [["no_user_offline_datasets", "0", "waiting", "n/a", "n/a", "no_real_offline_data_candidates"]]
    : catalog.datasets.map((dataset) => [
      dataset.datasetKey,
      dataset.symbol,
      dataset.timeframe,
      dataset.readinessScore,
      dataset.readinessVerdict,
      dataset.warnings.join(",") || dataset.blockingReasons.join(",") || "none"
    ]);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>User Offline Catalog</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">local catalog</span>
      </div>
      <section className="grid cols-4">
        <div className="card"><div className="metric-label">Candidates</div><div className="metric-value">{catalog.candidateCount}</div></div>
        <div className="card"><div className="metric-label">Ready</div><div className="metric-value">{catalog.readyCount}</div></div>
        <div className="card"><div className="metric-label">Limited</div><div className="metric-value">{catalog.limitedTrialCount}</div></div>
        <div className="card"><div className="metric-label">Blocked</div><div className="metric-value">{catalog.blockedCount}</div></div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Dataset", "Symbol", "Timeframe", "Score", "Readiness", "Warnings / Blocks"]} rows={rows} />
      </section>
    </>
  );
}
