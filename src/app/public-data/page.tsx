import { DataTable } from "../../components/tables/DataTable.tsx";
import { getKlineWorkspacePaths } from "../../lib/klineWorkspace.ts";

export default function PublicDataPage() {
  const workspace = getKlineWorkspacePaths();
  const downloadCommand = `node scripts/download-public-binance-klines.mjs --market spot --symbol BTCUSDT --interval 5m --start 2026-04 --end 2026-04 --out "${workspace.rawDownloadsDir}/binance/spot"`;
  const batchDownloadCommand = `node scripts/download-public-binance-klines-batch.mjs --market spot --symbols BTCUSDT,ETHUSDT --intervals 5m,15m --months 2026-03,2026-04 --out-root "${workspace.rawDownloadsDir}/binance/" --max-files 8 --skip-existing true --retry-count 2 --fail-fast false`;
  const normalizeCommand = "node scripts/normalize-public-kline-data.mjs --manifest k线数据分析/manifests/download_manifests/spot_BTCUSDT_5m_2026-04_2026-04.json";
  const batchNormalizeCommand = "node scripts/normalize-public-kline-batch.mjs --manifest-root \"k线数据分析/manifests/download_manifests/\"";
  const labCommand = `node scripts/run-single-strategy-lab.mjs --csv "${workspace.normalizedDir}/BTCUSDT_5m_public_binance_user_offline.csv" --meta "${workspace.normalizedDir}/BTCUSDT_5m_public_binance_user_offline.meta.json" --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out "${workspace.strategyLabRunsDir}/"`;
  const batchLabCommand = `node scripts/run-batch-strategy-lab.mjs --input-dir "${workspace.normalizedDir}/" --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out "${workspace.strategyLabRunsDir}/" --max-datasets 8`;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Public Data</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">public files only</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Step", "Command", "Boundary"]}
          rows={[
            ["Download", downloadCommand, "no login, no credential material"],
            ["Batch Download", batchDownloadCommand, "public static files only"],
            ["Normalize", normalizeCommand, "offline CSV conversion"],
            ["Batch Normalize", batchNormalizeCommand, "merge/sort/dedupe locally"],
            ["Strategy Lab", labCommand, "paper/research only"],
            ["Batch Strategy Lab", batchLabCommand, "no live execution"],
            ["Audit", "node scripts/audit-safety.mjs && node scripts/audit-research.mjs", "must not be BLOCKED"]
          ]}
        />
      </section>
    </>
  );
}
