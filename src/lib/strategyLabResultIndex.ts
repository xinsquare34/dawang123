import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export interface StrategyLabRunIndexEntry {
  runId: string;
  rootPath: string;
  dossierMarkdownPaths: string[];
  dossierJsonPaths: string[];
  candidateRankingPaths: string[];
  paperReplaySummaryPaths: string[];
  matrixPaths: string[];
  warnings: string[];
}

export interface StrategyLabResultIndex {
  generatedAt: string;
  runCount: number;
  dossierCount: number;
  candidateRankingCount: number;
  paperReplayCount: number;
  matrixCount: number;
  runsBySymbol: Record<string, number>;
  runsByTimeframe: Record<string, number>;
  runsByDatasetVersionId: Record<string, number>;
  latestDossier: string | null;
  missingArtifacts: string[];
  latestRun: StrategyLabRunIndexEntry | null;
  runs: StrategyLabRunIndexEntry[];
  warnings: string[];
}

function walkFiles(root: string): string[] {
  if (!existsSync(root)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    if (statSync(path).isDirectory()) output.push(...walkFiles(path));
    else output.push(path);
  }
  return output;
}

function runIdFromPath(root: string, path: string): string {
  const relative = path.slice(root.length).replace(/^\/+/, "");
  return relative.split("/")[0] || "root";
}

export function buildStrategyLabResultIndex(root = "data/research/strategy_lab_runs", outputPath?: string): StrategyLabResultIndex {
  const workspaceLikeRoot = basename(root) === "strategy_lab_runs"
    && ["dossiers", "candidate_rankings", "paper_replays", "matrix_results"].some((folder) => existsSync(join(dirname(root), folder)));
  const siblingRoots = workspaceLikeRoot ? [join(dirname(root), "dossiers"), join(dirname(root), "candidate_rankings"), join(dirname(root), "paper_replays"), join(dirname(root), "matrix_results")] : [];
  const files = [...walkFiles(root), ...siblingRoots.flatMap((path) => walkFiles(path))];
  const byRun = new Map<string, StrategyLabRunIndexEntry>();
  const runsBySymbol: Record<string, number> = {};
  const runsByTimeframe: Record<string, number> = {};
  const runsByDatasetVersionId: Record<string, number> = {};
  const ensure = (runId: string): StrategyLabRunIndexEntry => {
    const existing = byRun.get(runId);
    if (existing) return existing;
    const created: StrategyLabRunIndexEntry = {
      runId,
      rootPath: join(root, runId),
      dossierMarkdownPaths: [],
      dossierJsonPaths: [],
      candidateRankingPaths: [],
      paperReplaySummaryPaths: [],
      matrixPaths: [],
      warnings: []
    };
    byRun.set(runId, created);
    return created;
  };
  for (const path of files) {
    const runId = workspaceLikeRoot && !path.startsWith(root) ? "workspace_artifacts" : runIdFromPath(root, path);
    const entry = ensure(runId);
    if ((path.includes("strategy_lab_dossiers") || path.includes("/dossiers/")) && path.endsWith(".md")) entry.dossierMarkdownPaths.push(path);
    if ((path.includes("strategy_lab_dossiers") || path.includes("/dossiers/")) && path.endsWith(".json")) {
      entry.dossierJsonPaths.push(path);
      try {
        const parsed = JSON.parse(readFileSync(path, "utf8")) as { datasetManifest?: { symbol?: string; timeframe?: string; datasetId?: string }; datasetVersionId?: string };
        const symbol = parsed.datasetManifest?.symbol;
        const timeframe = parsed.datasetManifest?.timeframe;
        const datasetVersionId = parsed.datasetVersionId ?? parsed.datasetManifest?.datasetId;
        if (symbol) runsBySymbol[symbol] = (runsBySymbol[symbol] ?? 0) + 1;
        if (timeframe) runsByTimeframe[timeframe] = (runsByTimeframe[timeframe] ?? 0) + 1;
        if (datasetVersionId) runsByDatasetVersionId[datasetVersionId] = (runsByDatasetVersionId[datasetVersionId] ?? 0) + 1;
      } catch {
        entry.warnings.push(`dossier_json_invalid:${path}`);
      }
    }
    if (path.includes("candidate_rankings") && path.endsWith(".json")) entry.candidateRankingPaths.push(path);
    if (path.includes("paper_replays") && path.endsWith("summary.json")) entry.paperReplaySummaryPaths.push(path);
    if ((path.includes("matrices") || path.includes("matrix_results")) && path.endsWith(".json")) entry.matrixPaths.push(path);
  }
  const runs = [...byRun.values()].map((entry) => ({
    ...entry,
    warnings: detectMissingLinkedArtifacts(entry)
  }));
  const warnings = [
    ...(existsSync(root) ? [] : ["strategy_lab_runs_directory_missing"]),
    ...runs.flatMap((run) => run.warnings.map((warning) => `${run.runId}:${warning}`))
  ];
  const index: StrategyLabResultIndex = {
    generatedAt: new Date().toISOString(),
    runCount: runs.length,
    dossierCount: runs.reduce((sum, run) => sum + run.dossierMarkdownPaths.length, 0),
    candidateRankingCount: runs.reduce((sum, run) => sum + run.candidateRankingPaths.length, 0),
    paperReplayCount: runs.reduce((sum, run) => sum + run.paperReplaySummaryPaths.length, 0),
    matrixCount: runs.reduce((sum, run) => sum + run.matrixPaths.length, 0),
    runsBySymbol,
    runsByTimeframe,
    runsByDatasetVersionId,
    latestDossier: [...runs.flatMap((run) => run.dossierMarkdownPaths), ...runs.flatMap((run) => run.dossierJsonPaths)].at(-1) ?? null,
    missingArtifacts: warnings.filter((warning) => warning.includes("missing")),
    latestRun: runs.at(-1) ?? null,
    runs,
    warnings
  };
  if (outputPath) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(index, null, 2)}\n`);
  }
  return index;
}

export function queryStrategyLabRuns(index: StrategyLabResultIndex, predicate: (run: StrategyLabRunIndexEntry) => boolean): StrategyLabRunIndexEntry[] {
  return index.runs.filter(predicate);
}

export function summarizeLatestStrategyLabRun(index: StrategyLabResultIndex): string {
  const latest = index.latestRun;
  if (!latest) return "no_strategy_lab_runs";
  return `${latest.runId}: dossiers=${latest.dossierMarkdownPaths.length}; rankings=${latest.candidateRankingPaths.length}; replays=${latest.paperReplaySummaryPaths.length}`;
}

export function detectMissingLinkedArtifacts(run: StrategyLabRunIndexEntry): string[] {
  const warnings: string[] = [];
  if (run.dossierMarkdownPaths.length !== run.dossierJsonPaths.length) warnings.push("dossier_markdown_json_pair_mismatch");
  if (run.dossierMarkdownPaths.length > 0 && run.candidateRankingPaths.length === 0) warnings.push("candidate_ranking_missing");
  if (run.dossierMarkdownPaths.length > 0 && run.paperReplaySummaryPaths.length === 0) warnings.push("paper_replay_missing");
  for (const jsonPath of run.dossierJsonPaths) {
    try {
      const parsed = JSON.parse(readFileSync(jsonPath, "utf8")) as { candidateRankingArtifact?: { path?: string }; paperReplayArtifact?: { summaryPath?: string } };
      if (parsed.candidateRankingArtifact?.path && !existsSync(parsed.candidateRankingArtifact.path)) warnings.push(`linked_candidate_ranking_missing:${parsed.candidateRankingArtifact.path}`);
      if (parsed.paperReplayArtifact?.summaryPath && !existsSync(parsed.paperReplayArtifact.summaryPath)) warnings.push(`linked_paper_replay_missing:${parsed.paperReplayArtifact.summaryPath}`);
    } catch {
      warnings.push(`dossier_json_invalid:${jsonPath}`);
    }
  }
  return [...new Set(warnings)];
}
