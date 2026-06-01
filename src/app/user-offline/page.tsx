import { readFileSync } from "node:fs";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { importOfflineMarketData } from "../../lib/offlineMarketData.ts";
import { previewNormalizedOhlcvRows } from "../../lib/offlineCsvNormalizer.ts";
import { scoreRealDataReadiness } from "../../lib/realDataReadiness.ts";
import { auditTimeSeriesIntegrity } from "../../lib/timeSeriesIntegrity.ts";
import { buildUserOfflineIntakeReport } from "../../lib/userOfflineDataIntake.ts";

export default function UserOfflinePage() {
  const reports = buildUserOfflineIntakeReport();
  const rows = reports.length === 0
    ? [["no_candidates", "n/a", "n/a", "n/a", 0, "waiting_for_user_csv_meta", "place CSV and meta.json in data/user_offline"]]
    : reports.map((report) => {
      const csvText = report.csvExists ? readFileSync(report.csvPath, "utf8") : "";
      const preview = report.csvExists ? previewNormalizedOhlcvRows(csvText, 3) : null;
      const imported = report.csvExists ? importOfflineMarketData(csvText, {
        filename: report.csvPath,
        symbol: report.meta?.symbol,
        timeframe: report.meta?.timeframe,
        sourceLabel: report.meta?.sourceLabel
      }) : null;
      const integrity = imported && report.meta?.timeframe ? auditTimeSeriesIntegrity(imported.rows, report.meta.timeframe) : undefined;
      const readiness = scoreRealDataReadiness({ intake: report, integrity });
      const nextCommand = report.readyForTrial
        ? `node scripts/run-first-real-dataset-trial.mjs --csv ${report.csvPath} --meta ${report.metaPath} --strategy trend_momentum_v1 --out data/research/real_offline_trials/`
        : report.blockingReasons.join(",") || "fix CSV/meta before trial";
      return [
        report.filename,
        preview?.detectedSchema ?? "missing",
        preview?.verdict ?? "missing",
        integrity?.verdict ?? "not_checked",
        report.rowCount,
        `${readiness.totalScore}/${readiness.verdict}`,
        nextCommand
      ];
    });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>User Offline Data</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">local files only</span>
      </div>
      <section className="card">
        <DataTable headers={["File", "Detected Schema", "Normalize", "Time Integrity", "Rows", "Readiness", "Next Action"]} rows={rows} />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Onboarding Step", "Command / Requirement", "Boundary"]}
          rows={[
            ["prepare normalized CSV", "node scripts/prepare-user-offline-data.mjs --input ~/Downloads/BTCUSDT_5m.csv --symbol BTCUSDT --timeframe 5m --exchange user_provided_exchange_name --out data/user_offline/", "local files only"],
            ["required CSV fields", "timestamp,open,high,low,close,volume", "no account fields"],
            ["meta sourceType", "user_offline", "no credential material"],
            ["trial command", "node scripts/run-first-real-dataset-trial.mjs --csv data/user_offline/<file>.csv --meta data/user_offline/<file>.meta.json --strategy trend_momentum_v1 --out data/research/real_offline_trials/", "offline research only"]
          ]}
        />
      </section>
    </>
  );
}
