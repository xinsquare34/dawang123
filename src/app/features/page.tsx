import { DataTable } from "../../components/tables/DataTable.tsx";
import { createFeatureStore } from "../../lib/featureStore.ts";

export default function FeaturesPage() {
  const store = createFeatureStore();
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Feature Store</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{store.features.length} features</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Feature", "Category", "Status", "Leakage Risk", "Lookback"]}
          rows={store.features.slice(0, 20).map((feature) => [feature.featureId, feature.category, feature.status, feature.dataLeakageRisk, feature.lookbackBars])}
        />
      </section>
    </>
  );
}
