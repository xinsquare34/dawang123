import { DataTable } from "../../components/tables/DataTable.tsx";
import { exportDatasetManifestMarkdown, exportExperimentSummaryMarkdown } from "../../lib/batchReportExporter.ts";
import { getDatasetRegistry, loadDatasetBars } from "../../lib/datasetRegistry.ts";
import { createDatasetManifest } from "../../lib/datasetManifest.ts";
import { validateOHLCVData } from "../../lib/dataQuality.ts";

export default function ExportsPage() {
  const dataset = getDatasetRegistry()[0]!;
  const rows = loadDatasetBars(dataset.id);
  const manifest = createDatasetManifest({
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
    persist: false
  });
  const datasetExport = exportDatasetManifestMarkdown([manifest]);
  const experimentExport = exportExperimentSummaryMarkdown([]);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Report Exports</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">markdown ready</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Export", "Markdown Path", "JSON Path", "Generated", "Preview"]}
          rows={[
            [datasetExport.filename, `data/research/exports/${datasetExport.filename}`, "generated_by_dossier", "on_export", datasetExport.markdown.slice(0, 60)],
            [experimentExport.filename, `data/research/exports/${experimentExport.filename}`, "generated_by_dossier", "on_export", experimentExport.markdown.slice(0, 60)]
          ]}
        />
      </section>
    </>
  );
}
