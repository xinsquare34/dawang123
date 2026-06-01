import { DataTable } from "../../components/tables/DataTable.tsx";
import { generateUserOfflineMetaTemplate } from "../../lib/metaTemplateGenerator.ts";

export default function DataPrepPage() {
  const template = generateUserOfflineMetaTemplate({
    csvFilename: "BTCUSDT_5m_2024_2025_user_offline.csv",
    symbol: "BTCUSDT",
    timeframe: "5m",
    exchangeLabel: "user_provided_exchange_name"
  });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Data Prep</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">offline only</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Item", "Requirement", "Notes"]}
          rows={[
            ["CSV location", "data/user_offline/", "user-provided local file only"],
            ["Required fields", "timestamp,open,high,low,close,volume", "aliases can be normalized"],
            ["Supported aliases", "time/openTime/date/datetime, o/h/l/c/v, vol", "preview before trial"],
            ["Metadata", "<csv>.meta.json", "sourceType must be user_offline"],
            ["Safety", "No Live Execution", "no exchange connection or credential material"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Command", "Purpose", "Result"]}
          rows={[
            ["node scripts/prepare-user-offline-data.mjs --input ~/Downloads/BTCUSDT_5m.csv --symbol BTCUSDT --timeframe 5m --exchange user_provided_exchange_name --out data/user_offline/", "normalize local CSV and generate meta template", "writes data/user_offline CSV/meta when schema passes"],
            ["node scripts/run-first-real-dataset-trial.mjs --csv data/user_offline/BTCUSDT_5m_user_offline.csv --meta data/user_offline/BTCUSDT_5m_user_offline.meta.json --strategy trend_momentum_v1 --out data/research/real_offline_trials/", "run offline dossier trial", "research report only"],
            ["node scripts/record-local-build-verification.mjs --npmInstall pass --typecheck pass --build pass --devServer pass --url http://localhost:3000", "record user local build validation", "UI readiness becomes user-reported verified"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <pre>{JSON.stringify(template.metadata, null, 2)}</pre>
      </section>
    </>
  );
}
