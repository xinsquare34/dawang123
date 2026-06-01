import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildKlineWorkspaceDatasetCatalog, saveKlineWorkspaceDatasetCatalog, type KlineWorkspaceDatasetCatalog } from "./klineWorkspaceDatasetCatalog.ts";
import { buildKlineCoverageMatrix, saveKlineCoverageMatrix, type KlineCoverageMatrix } from "./klineCoverageMatrix.ts";
import { auditKlineOverlap, saveKlineOverlapAudit, type KlineOverlapAuditReport } from "./klineOverlapAudit.ts";
import { listKlineDatasetVersionLocks, type KlineDatasetVersionLock } from "./klineDatasetVersionLock.ts";
import { buildKlineWorkspaceIndex, saveKlineWorkspaceIndex } from "./klineWorkspaceIndex.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface Phase26CoverageTarget {
  symbols: ["BTCUSDT", "ETHUSDT"];
  primaryTimeframe: "15m";
  diagnosticTimeframes: ["5m"];
  targetMonths: string[];
}

export interface Phase26DownloadCommand {
  symbol: "BTCUSDT" | "ETHUSDT";
  interval: "15m";
  month: string;
  command: string;
}

export interface Phase26DataCoverageRepairReport {
  generatedAt: string;
  phase: "26-A";
  objective: "BTC_ETH_15m_multi_month_data_coverage_repair";
  workspaceRoot: "k线数据分析";
  target: Phase26CoverageTarget;
  existingPrimaryCells: Array<{ symbol: string; month: string; rowCount: number; qualityScore: number }>;
  missingPrimaryCells: Array<{ symbol: string; month: string }>;
  downloadCommands: Phase26DownloadCommand[];
  batchDownloadCommand: string;
  normalizationCommand: string;
  catalog: KlineWorkspaceDatasetCatalog;
  coverageMatrix: KlineCoverageMatrix;
  versionLocks: KlineDatasetVersionLock[];
  overlapAudit: KlineOverlapAuditReport[];
  dataReadyForV41Replay: boolean;
  warnings: string[];
  noLiveExecution: true;
}

const DEFAULT_MONTHS = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04"];

function commandFor(symbol: "BTCUSDT" | "ETHUSDT", month: string): string {
  return `node scripts/download-public-binance-klines.mjs --market spot --symbol ${symbol} --interval 15m --start ${month} --end ${month} --out "k线数据分析/raw_downloads/binance/spot/"`;
}

function inferExistingMonthsFromLocks(locks: KlineDatasetVersionLock[], symbol: string, timeframe: string): Set<string> {
  const months = new Set<string>();
  for (const lock of locks.filter((item) => item.symbol === symbol && item.timeframe === timeframe)) {
    for (const month of lock.months) months.add(month);
  }
  return months;
}

export function buildPhase26DataCoverageRepairReport(input: { targetMonths?: string[]; projectRoot?: string } = {}): Phase26DataCoverageRepairReport {
  const projectRoot = input.projectRoot ?? ".";
  const targetMonths = input.targetMonths ?? DEFAULT_MONTHS;
  const catalog = buildKlineWorkspaceDatasetCatalog(projectRoot);
  const versionLocks = listKlineDatasetVersionLocks(projectRoot);
  const coverageMatrix = buildKlineCoverageMatrix({ catalog, symbols: ["BTCUSDT", "ETHUSDT"], timeframes: ["15m"], months: targetMonths });
  const overlapAudit = versionLocks.filter((lock) => lock.symbol === "BTCUSDT" || lock.symbol === "ETHUSDT").filter((lock) => lock.timeframe === "15m" || lock.timeframe === "5m").map(auditKlineOverlap);
  const existingPrimaryCells = coverageMatrix.coverageCells
    .filter((cell) => cell.exists && cell.timeframe === "15m")
    .map((cell) => ({ symbol: cell.symbol, month: cell.month, rowCount: cell.rowCount, qualityScore: cell.qualityScore }));
  const missingPrimaryCells = (["BTCUSDT", "ETHUSDT"] as const).flatMap((symbol) => {
    const existingMonths = inferExistingMonthsFromLocks(versionLocks, symbol, "15m");
    return targetMonths.filter((month) => !existingMonths.has(month)).map((month) => ({ symbol, month }));
  });
  const downloadCommands = missingPrimaryCells.map((cell) => ({ symbol: cell.symbol, interval: "15m" as const, month: cell.month, command: commandFor(cell.symbol, cell.month) }));
  const missingMonths = [...new Set(missingPrimaryCells.map((cell) => cell.month))].sort();
  const batchDownloadCommand = missingMonths.length === 0
    ? "No missing BTC/ETH 15m months for the Phase 26-A target."
    : `node scripts/download-public-binance-klines-batch.mjs --market spot --symbols BTCUSDT,ETHUSDT --intervals 15m --months ${missingMonths.join(",")} --out-root "k线数据分析/raw_downloads/binance/" --skip-existing true --fail-fast false --retry-count 1`;
  const dataReadyForV41Replay = missingPrimaryCells.length === 0 && overlapAudit.every((report) => report.verdict !== "reject");
  const warnings = [
    ...(missingPrimaryCells.length > 0 ? [`phase26_missing_primary_15m_cells:${missingPrimaryCells.length}`] : []),
    ...(overlapAudit.some((report) => report.verdict !== "pass") ? ["phase26_overlap_or_gap_warnings_present"] : []),
    ...(dataReadyForV41Replay ? [] : ["phase26_data_not_yet_ready_for_v41_replay"])
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "26-A",
    objective: "BTC_ETH_15m_multi_month_data_coverage_repair",
    workspaceRoot: "k线数据分析",
    target: {
      symbols: ["BTCUSDT", "ETHUSDT"],
      primaryTimeframe: "15m",
      diagnosticTimeframes: ["5m"],
      targetMonths
    },
    existingPrimaryCells,
    missingPrimaryCells,
    downloadCommands,
    batchDownloadCommand,
    normalizationCommand: `node scripts/normalize-public-kline-batch.mjs --manifest-root "k线数据分析/manifests/download_manifests/"`,
    catalog,
    coverageMatrix,
    versionLocks,
    overlapAudit,
    dataReadyForV41Replay,
    warnings,
    noLiveExecution: true
  };
}

export function writePhase26DataCoverageRepairArtifacts(report = buildPhase26DataCoverageRepairReport()): Phase26DataCoverageRepairReport {
  const paths = getKlineWorkspacePaths();
  const reportPath = join(paths.indexesDir, "phase26_data_coverage_repair.json");
  const dossierPath = join(paths.dossiersDir, "phase26_data_coverage_repair.md");
  mkdirSync(dirname(reportPath), { recursive: true });
  saveKlineWorkspaceDatasetCatalog(report.catalog);
  saveKlineCoverageMatrix(report.coverageMatrix);
  saveKlineOverlapAudit(report.overlapAudit);
  saveKlineWorkspaceIndex(buildKlineWorkspaceIndex("."));
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase26DataCoverageDossier(report));
  return report;
}

export function generatePhase26DataCoverageDossier(report: Phase26DataCoverageRepairReport): string {
  return `# Phase 26-A BTC/ETH 15m Multi-Month Data Coverage Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Objective
Repair data coverage before any v4.1 strategy change. This phase expands and audits BTCUSDT/ETHUSDT 15m public Kline coverage inside the isolated kline workspace.

## Target Coverage
Symbols: ${report.target.symbols.join(", ")}.
Primary timeframe: ${report.target.primaryTimeframe}.
Diagnostic timeframe: ${report.target.diagnosticTimeframes.join(", ")}.
Target months: ${report.target.targetMonths.join(", ")}.

## Existing Primary Cells
${report.existingPrimaryCells.map((cell) => `- ${cell.symbol} ${cell.month}: rows=${cell.rowCount}, quality=${cell.qualityScore}`).join("\n") || "- none"}

## Missing Primary Cells
${report.missingPrimaryCells.map((cell) => `- ${cell.symbol} ${cell.month}`).join("\n") || "- none"}

## Batch Download Command
\`\`\`bash
${report.batchDownloadCommand}
\`\`\`

## Normalization Command
\`\`\`bash
${report.normalizationCommand}
\`\`\`

## Version Locks
Version lock count: ${report.versionLocks.length}.

## Overlap / Duplicate Audit
Rejected overlap reports: ${report.overlapAudit.filter((item) => item.verdict === "reject").length}.
Warning overlap reports: ${report.overlapAudit.filter((item) => item.verdict === "warning").length}.

## Gate
Ready for v4.1 replay: ${String(report.dataReadyForV41Replay)}.
Warnings: ${report.warnings.join(", ") || "none"}.

## No Live Execution Notice
This phase uses public historical files only. It does not log in, does not use credentials, does not access accounts, does not submit orders, and does not authorize testnet or live execution.
`;
}

export function readPhase26DataCoverageRepairReport(path = "k线数据分析/indexes/phase26_data_coverage_repair.json"): Phase26DataCoverageRepairReport | null {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as Phase26DataCoverageRepairReport : null;
}
