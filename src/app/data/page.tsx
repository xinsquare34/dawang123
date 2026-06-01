import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { getDatasetRegistry } from "../../lib/datasetRegistry.ts";
import { mockBars, mockDataQuality } from "../../lib/mockData.ts";

export default function DataImportPage() {
  const registry = getDatasetRegistry();
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Data Import</h2>
          <p>Local CSV, mock data, manual import, and offline datasets only</p>
        </div>
        <span className={`badge ${mockDataQuality.verdict === "pass" ? "good" : "warn"}`}>{mockDataQuality.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Rows" value={mockDataQuality.rowCount} />
        <MetricCard label="Missing Rows" value={mockDataQuality.missingRows} />
        <MetricCard label="Duplicate Rows" value={mockDataQuality.duplicateRows} />
        <MetricCard label="Completeness" value={mockDataQuality.dataCompletenessScore} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <div className="form-grid">
          <label>
            CSV Path
            <input value="data/sample_ohlcv.csv" readOnly />
          </label>
          <label>
            Symbol
            <input value="MOCK-USDT" readOnly />
          </label>
          <label>
            Timeframe
            <input value="5m" readOnly />
          </label>
        </div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Dataset", "Pattern", "Timeframe", "Rows", "Synthetic", "Quality"]}
          rows={registry.map((dataset) => [
            dataset.id,
            dataset.marketPattern,
            dataset.timeframe,
            dataset.rowCount,
            String(dataset.synthetic),
            dataset.dataQualityScore
          ])}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Timestamp", "Open", "High", "Low", "Close", "Volume"]}
          rows={mockBars.slice(0, 8).map((bar) => [new Date(bar.timestamp).toISOString(), bar.open.toFixed(4), bar.high.toFixed(4), bar.low.toFixed(4), bar.close.toFixed(4), Math.round(bar.volume)])}
        />
      </section>
    </>
  );
}
