import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { getDatasetRegistry } from "../../lib/datasetRegistry.ts";
import { computeParameterSetHash } from "../../lib/experimentRegistry.ts";
import { computeStrategyLogicHash, computeParameterSchemaHash } from "../../lib/strategyVersionRegistry.ts";

export default function ResearchPage() {
  const datasets = getDatasetRegistry();
  const logicHash = computeStrategyLogicHash("trend momentum v1 research rules");
  const schemaHash = computeParameterSchemaHash({ adx: "number", volumeRatio: "number" });
  const parameterHash = computeParameterSetHash({ adx: 20, volumeRatio: 1.3 });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Research Registry</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">local artifacts only</span>
      </div>
      <div className="grid cols-3">
        <MetricCard label="Datasets" value={datasets.length} sub="synthetic fixtures" />
        <MetricCard label="Strategy Logic Hash" value={logicHash.slice(0, 12)} />
        <MetricCard label="Parameter Hash" value={parameterHash.slice(0, 12)} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Registry Item", "Value", "Audit Note"]}
          rows={[
            ["strategyVersion", "trend_momentum@research-v1", "version required for reports"],
            ["logicHash", logicHash.slice(0, 24), "detects silent strategy changes"],
            ["parameterSchemaHash", schemaHash.slice(0, 24), "detects parameter schema changes"],
            ["artifactStore", "data/research/", "hash required for saved reports"]
          ]}
        />
      </section>
    </>
  );
}
