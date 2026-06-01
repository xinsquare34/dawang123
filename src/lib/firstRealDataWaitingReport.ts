export interface FirstRealDataWaitingReport {
  generatedAt: string;
  userOfflineDir: string;
  candidateCount: number;
  expectedFiles: string[];
  exampleCsvName: string;
  exampleMetaName: string;
  requiredColumns: string[];
  exampleMetaJson: Record<string, string>;
  commandsToPrepareData: string[];
  commandsToRunSingleLab: string[];
  commandsToRunBatchLab: string[];
  warnings: string[];
  nextRequiredActions: string[];
}

export function buildFirstRealDataWaitingReport(input: { userOfflineDir?: string; candidateCount?: number } = {}): FirstRealDataWaitingReport {
  const userOfflineDir = input.userOfflineDir ?? "data/user_offline";
  const exampleCsvName = "BTCUSDT_5m_user_offline.csv";
  const exampleMetaName = "BTCUSDT_5m_user_offline.meta.json";
  return {
    generatedAt: new Date().toISOString(),
    userOfflineDir,
    candidateCount: input.candidateCount ?? 0,
    expectedFiles: [`${userOfflineDir}/${exampleCsvName}`, `${userOfflineDir}/${exampleMetaName}`],
    exampleCsvName,
    exampleMetaName,
    requiredColumns: ["timestamp", "open", "high", "low", "close", "volume"],
    exampleMetaJson: {
      sourceLabel: "user_offline_export",
      exchangeLabel: "user_provided_exchange_name",
      symbol: "BTCUSDT",
      timeframe: "5m",
      sourceType: "user_offline",
      exportedAt: "2026-05-22T00:00:00.000Z",
      timezone: "UTC",
      notes: "User-provided offline historical OHLCV. No credential material stored."
    },
    commandsToPrepareData: [
      "node scripts/prepare-user-offline-data.mjs --input ~/Downloads/BTCUSDT_5m.csv --symbol BTCUSDT --timeframe 5m --exchange user_provided_exchange_name --out data/user_offline/ --preview-rows 5"
    ],
    commandsToRunSingleLab: [
      "node scripts/run-single-strategy-lab.mjs --csv data/user_offline/BTCUSDT_5m_user_offline.csv --meta data/user_offline/BTCUSDT_5m_user_offline.meta.json --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/"
    ],
    commandsToRunBatchLab: [
      "node scripts/run-batch-strategy-lab.mjs --input-dir data/user_offline/ --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/"
    ],
    warnings: ["waiting_for_user_real_offline_data", "synthetic_data_must_not_be_used_as_real_offline_evidence"],
    nextRequiredActions: ["provide local CSV and meta.json", "run preparation CLI", "run audit-safety and audit-research after Strategy Lab"]
  };
}

export function generateFirstRealDataWaitingReportMarkdown(report: FirstRealDataWaitingReport): string {
  return [
    "# Phase 13 Waiting For First Real Offline Data",
    "",
    "Research / Backtest / Paper / Testnet-ready / No Live Execution",
    "",
    "No user-provided real offline CSV/meta pair is ready. The system must remain waiting and must not fabricate a trial.",
    "",
    "## Expected Files",
    ...report.expectedFiles.map((file) => `- ${file}`),
    "",
    "## Required CSV Columns",
    report.requiredColumns.join(","),
    "",
    "## Example Meta JSON",
    "```json",
    JSON.stringify(report.exampleMetaJson, null, 2),
    "```",
    "",
    "## Prepare Command",
    "```bash",
    ...report.commandsToPrepareData,
    "```",
    "",
    "## Single Strategy Lab Command",
    "```bash",
    ...report.commandsToRunSingleLab,
    "```",
    "",
    "## Batch Strategy Lab Command",
    "```bash",
    ...report.commandsToRunBatchLab,
    "```",
    "",
    "## Warnings",
    ...report.warnings.map((warning) => `- ${warning}`),
    "",
    "## Next Required Actions",
    ...report.nextRequiredActions.map((action) => `- ${action}`)
  ].join("\n");
}

export function generateFirstRealDataWaitingReportJson(report: FirstRealDataWaitingReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
