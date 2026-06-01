import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import { listKlineDatasetVersionLocks } from "./klineDatasetVersionLock.ts";

export interface KlineWorkspaceIndex {
  generatedAt: string;
  rawDownloadCount: number;
  extractedCount: number;
  normalizedDatasetCount: number;
  manifestCount: number;
  qualityReportCount: number;
  strategyLabRunCount: number;
  dossierCount: number;
  paperReplayCount: number;
  candidateRankingCount: number;
  matrixResultCount: number;
  datasetVersionLockCount: number;
  latestDataset: string | null;
  latestDossier: string | null;
  latestPortfolioDossier: string | null;
  warnings: string[];
  status: "ready" | "waiting" | "warning";
}

function files(root: string, predicate: (path: string) => boolean = () => true): string[] {
  if (!existsSync(root)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    if (statSync(path).isDirectory()) output.push(...files(path, predicate));
    else if (predicate(path)) output.push(path);
  }
  return output;
}

function latest(paths: string[]): string | null {
  if (paths.length === 0) return null;
  return paths.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null;
}

export function buildKlineWorkspaceIndex(projectRoot = "."): KlineWorkspaceIndex {
  const ws = getKlineWorkspacePaths(projectRoot);
  const raw = files(ws.rawDownloadsDir, (path) => path.endsWith(".zip") || path.endsWith(".csv"));
  const extracted = files(ws.extractedDir, (path) => path.endsWith(".csv"));
  const normalized = files(ws.normalizedDir, (path) => path.endsWith(".csv"));
  const manifests = files(ws.manifestsDir, (path) => path.endsWith(".json"));
  const quality = files(ws.qualityReportsDir, (path) => path.endsWith(".json"));
  const runs = files(ws.strategyLabRunsDir, (path) => path.endsWith(".json"));
  const dossiers = files(ws.dossiersDir, (path) => path.endsWith(".md") || path.endsWith(".json"));
  const replays = files(ws.paperReplaysDir, (path) => path.endsWith(".json"));
  const rankings = files(ws.candidateRankingsDir, (path) => path.endsWith(".json"));
  const matrices = files(ws.matrixResultsDir, (path) => path.endsWith(".json"));
  const warnings = [
    ...(normalized.length === 0 ? ["no_normalized_public_kline_datasets"] : []),
    ...(dossiers.length === 0 ? ["no_strategy_lab_dossiers"] : [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    rawDownloadCount: raw.length,
    extractedCount: extracted.length,
    normalizedDatasetCount: normalized.length,
    manifestCount: manifests.length,
    qualityReportCount: quality.length,
    strategyLabRunCount: runs.length,
    dossierCount: dossiers.length,
    paperReplayCount: replays.length,
    candidateRankingCount: rankings.length,
    matrixResultCount: matrices.length,
    datasetVersionLockCount: listKlineDatasetVersionLocks(projectRoot).length,
    latestDataset: latest(normalized),
    latestDossier: latest(dossiers),
    latestPortfolioDossier: latest(dossiers.filter((path) => path.includes("portfolio_offline_dossier"))),
    warnings,
    status: warnings.length === 0 ? "ready" : normalized.length > 0 ? "warning" : "waiting"
  };
}

export function saveKlineWorkspaceIndex(index: KlineWorkspaceIndex, projectRoot = "."): string {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_workspace_index.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(index, null, 2)}\n`);
  return path;
}
