import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";

export interface KlineWorkspace {
  rootDir: string;
  rawDownloadsDir: string;
  extractedDir: string;
  normalizedDir: string;
  manifestsDir: string;
  qualityReportsDir: string;
  strategyLabRunsDir: string;
  dossiersDir: string;
  paperReplaysDir: string;
  candidateRankingsDir: string;
  matrixResultsDir: string;
  indexesDir: string;
  logsDir: string;
}

export interface KlineWorkspaceValidationReport {
  workspace: KlineWorkspace;
  exists: boolean;
  missingDirectories: string[];
  createdDirectories: string[];
  verdict: "pass" | "warning";
}

export const KLINE_WORKSPACE_NAME = "k线数据分析";

export function getKlineWorkspacePaths(projectRoot = "."): KlineWorkspace {
  const rootDir = join(projectRoot, KLINE_WORKSPACE_NAME);
  return {
    rootDir,
    rawDownloadsDir: join(rootDir, "raw_downloads"),
    extractedDir: join(rootDir, "extracted"),
    normalizedDir: join(rootDir, "normalized", "user_offline"),
    manifestsDir: join(rootDir, "manifests"),
    qualityReportsDir: join(rootDir, "quality_reports"),
    strategyLabRunsDir: join(rootDir, "strategy_lab_runs"),
    dossiersDir: join(rootDir, "dossiers"),
    paperReplaysDir: join(rootDir, "paper_replays"),
    candidateRankingsDir: join(rootDir, "candidate_rankings"),
    matrixResultsDir: join(rootDir, "matrix_results"),
    indexesDir: join(rootDir, "indexes"),
    logsDir: join(rootDir, "logs")
  };
}

function requiredDirectories(workspace: KlineWorkspace): string[] {
  return [
    workspace.rootDir,
    join(workspace.rawDownloadsDir, "binance", "spot"),
    join(workspace.rawDownloadsDir, "binance", "futures"),
    join(workspace.extractedDir, "binance"),
    workspace.normalizedDir,
    join(workspace.manifestsDir, "download_manifests"),
    join(workspace.manifestsDir, "dataset_manifests"),
    join(workspace.manifestsDir, "sha256"),
    workspace.qualityReportsDir,
    workspace.strategyLabRunsDir,
    workspace.dossiersDir,
    workspace.paperReplaysDir,
    workspace.candidateRankingsDir,
    workspace.matrixResultsDir,
    workspace.indexesDir,
    workspace.logsDir
  ];
}

export function validateKlineWorkspace(projectRoot = "."): KlineWorkspaceValidationReport {
  const workspace = getKlineWorkspacePaths(projectRoot);
  const missingDirectories = requiredDirectories(workspace).filter((dir) => !existsSync(dir));
  return {
    workspace,
    exists: existsSync(workspace.rootDir),
    missingDirectories,
    createdDirectories: [],
    verdict: missingDirectories.length === 0 ? "pass" : "warning"
  };
}

export function ensureKlineWorkspace(projectRoot = "."): KlineWorkspaceValidationReport {
  const before = validateKlineWorkspace(projectRoot);
  const createdDirectories: string[] = [];
  for (const dir of before.missingDirectories) {
    mkdirSync(dir, { recursive: true });
    createdDirectories.push(dir);
  }
  const after = validateKlineWorkspace(projectRoot);
  return { ...after, createdDirectories };
}

export function summarizeKlineWorkspace(report: KlineWorkspaceValidationReport): string {
  return report.verdict === "pass"
    ? `${KLINE_WORKSPACE_NAME} workspace ready`
    : `${KLINE_WORKSPACE_NAME} workspace missing ${report.missingDirectories.length} directories`;
}

function collectLargeFiles(root: string, minBytes: number): string[] {
  if (!existsSync(root)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(root)) {
    if (entry === "node_modules" || entry === ".next" || entry === ".git") continue;
    const path = join(root, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) output.push(...collectLargeFiles(path, minBytes));
    else if (stats.size > minBytes && /\.(csv|zip|parquet)$/i.test(entry)) output.push(path);
  }
  return output;
}

export function preventLargeDataOutsideWorkspace(projectRoot = ".", minBytes = 10 * 1024 * 1024): { pass: boolean; offendingFiles: string[] } {
  const workspaceRoot = resolve(getKlineWorkspacePaths(projectRoot).rootDir);
  const offendingFiles = collectLargeFiles(projectRoot, minBytes)
    .filter((path) => !resolve(path).startsWith(workspaceRoot))
    .map((path) => relative(projectRoot, path));
  return { pass: offendingFiles.length === 0, offendingFiles };
}

export function workspaceBasename(projectRoot = "."): string {
  return basename(getKlineWorkspacePaths(projectRoot).rootDir);
}
