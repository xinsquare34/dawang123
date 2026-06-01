import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildKlineIsolationReport } from "../../lib/klineDataIsolationPolicy.ts";
import { getKlineWorkspacePaths, validateKlineWorkspace } from "../../lib/klineWorkspace.ts";
import { buildKlineWorkspaceDatasetCatalog } from "../../lib/klineWorkspaceDatasetCatalog.ts";
import { buildKlineCoverageMatrix } from "../../lib/klineCoverageMatrix.ts";
import { buildKlineWorkspaceIndex } from "../../lib/klineWorkspaceIndex.ts";
import { buildStrategyLabResultIndex } from "../../lib/strategyLabResultIndex.ts";
import { buildDualAccountReplayIndex } from "../../lib/dualAccountReplayIndex.ts";
import { existsSync, readFileSync, readdirSync } from "node:fs";

function countFiles(path: string): number {
  if (!existsSync(path)) return 0;
  return readdirSync(path, { recursive: true }).filter((entry) => String(entry).includes(".")).length;
}

export default function KlineAnalysisPage() {
  const workspace = getKlineWorkspacePaths();
  const validation = validateKlineWorkspace();
  const isolation = buildKlineIsolationReport();
  const resultIndex = buildStrategyLabResultIndex(workspace.strategyLabRunsDir);
  const dualReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays");
  const repairedReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_repaired");
  const v3ReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_v3");
  const v3Robustness = existsSync("k线数据分析/indexes/v3_dual_account_robustness_score.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/v3_dual_account_robustness_score.json", "utf8")) as { verdict?: string; totalScore?: number }
    : null;
  const noTradeAudit = existsSync("k线数据分析/indexes/no_trade_opportunity_audit.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/no_trade_opportunity_audit.json", "utf8")) as { verdict?: string; noTradeRate?: number }
    : null;
  const workspaceIndex = buildKlineWorkspaceIndex();
  const catalog = buildKlineWorkspaceDatasetCatalog();
  const coverage = buildKlineCoverageMatrix({ catalog, symbols: ["BTCUSDT", "ETHUSDT"], timeframes: ["5m", "15m"], months: ["2026-03", "2026-04"] });
  const normalizedCount = countFiles(workspace.normalizedDir);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>K线数据分析</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${validation.verdict === "pass" ? "good" : "warn"}`}>{validation.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Workspace" value={validation.exists ? "exists" : "missing"} sub={workspace.rootDir} />
        <MetricCard label="Raw Downloads" value={countFiles(workspace.rawDownloadsDir)} sub="ZIP/CSV only inside workspace" />
        <MetricCard label="Extracted" value={countFiles(workspace.extractedDir)} sub="public data extracts" />
        <MetricCard label="Normalized" value={normalizedCount} sub="Hermes CSV/meta" />
        <MetricCard label="Manifests" value={countFiles(workspace.manifestsDir)} sub="download + dataset hashes" />
        <MetricCard label="Strategy Lab Runs" value={resultIndex.runCount} sub="workspace index" />
        <MetricCard label="Latest Dossier" value={resultIndex.dossierCount} sub={resultIndex.latestRun?.runId ?? "none"} />
        <MetricCard label="Isolation" value={isolation.verdict} sub={isolation.warnings.at(0) ?? "no large external kline files"} />
        <MetricCard label="Coverage" value={coverage.sufficientCoverage ? "pass" : "incomplete"} sub={`${coverage.coverageCells.length - coverage.missingCells.length}/${coverage.coverageCells.length} cells`} />
        <MetricCard label="Version Locks" value={workspaceIndex.datasetVersionLockCount} sub="reproducible datasets" />
        <MetricCard label="Portfolio Dossier" value={workspaceIndex.latestPortfolioDossier ? "present" : "missing"} sub={workspaceIndex.latestPortfolioDossier ?? "not generated"} />
        <MetricCard label="Status" value={workspaceIndex.status} sub={workspaceIndex.warnings.at(0) ?? "workspace ready"} />
        <MetricCard label="Dual Replay" value={dualReplayIndex.replayCount} sub={dualReplayIndex.verdict} />
        <MetricCard label="Repaired Replay" value={repairedReplayIndex.replayCount} sub={repairedReplayIndex.verdict} />
        <MetricCard label="V3 Replay" value={v3ReplayIndex.replayCount} sub={v3ReplayIndex.verdict} />
        <MetricCard label="V3 Robustness" value={v3Robustness?.verdict ?? "not_run"} sub={v3Robustness?.totalScore ?? "awaiting low-frequency replay"} />
        <MetricCard label="No-Trade Audit" value={noTradeAudit?.verdict ?? "not_run"} sub={noTradeAudit?.noTradeRate !== undefined ? `${(noTradeAudit.noTradeRate * 100).toFixed(1)}% no-trade` : "not run"} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Item", "Path", "Status"]}
          rows={[
            ["raw_downloads", workspace.rawDownloadsDir, "public files only"],
            ["normalized", workspace.normalizedDir, "CSV/meta workspace source"],
            ["strategy_lab_runs", workspace.strategyLabRunsDir, "offline Strategy Lab"],
            ["dossiers", workspace.dossiersDir, "research reports"],
            ["indexes", workspace.indexesDir, "manifest and hash indexes"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Dataset", "Timeframe", "Rows", "Ready", "Warnings"]}
          rows={catalog.datasets.map((dataset) => [
            dataset.symbol,
            dataset.timeframe,
            dataset.rowCount,
            dataset.readyForStrategyLab ? "yes" : "no",
            dataset.warnings.join(",") || "none"
          ])}
        />
      </section>
    </>
  );
}
