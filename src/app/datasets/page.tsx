import { DataTable } from "../../components/tables/DataTable.tsx";
import { getDatasetRegistry, loadDatasetBars } from "../../lib/datasetRegistry.ts";
import { createDatasetManifest } from "../../lib/datasetManifest.ts";
import { validateOHLCVData } from "../../lib/dataQuality.ts";

export default function DatasetsPage() {
  const registry = getDatasetRegistry();
  const manifests = registry.map((dataset) => {
    const rows = loadDatasetBars(dataset.id);
    return createDatasetManifest({
      datasetId: dataset.id,
      filename: dataset.filename,
      rows,
      symbol: dataset.symbol,
      timeframe: dataset.timeframe,
      sourceLabel: "synthetic_fixture",
      sourceType: "synthetic",
      exchangeLabel: "none",
      schemaType: "generic_ohlcv",
      dataQualityReport: validateOHLCVData(rows),
      regimeCoverageSummary: dataset.marketPattern,
      persist: false
    });
  });
  const rows = [
    ...manifests.map((manifest) => [
      manifest.datasetId,
      manifest.sourceType,
      manifest.provenanceStatus,
      manifest.promotionCap,
      manifest.rowCount,
      manifest.dataQualityScore,
      manifest.sha256.slice(0, 16)
    ]),
    ["user_offline_pending", "user_offline", "needs_provenance", "blocked_until_import", 0, 0, "awaiting_csv"]
  ];
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Dataset Manifests</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">manifest view</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Dataset", "Source Type", "Provenance", "Promotion Cap", "Rows", "Quality", "SHA256"]}
          rows={rows}
        />
      </section>
    </>
  );
}
