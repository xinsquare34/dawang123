import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface DualAccountReplayIndex {
  generatedAt: string;
  replayCount: number;
  bySymbol: Record<string, number>;
  byTimeframe: Record<string, number>;
  hedgeCycleJournalCount: number;
  equityCurveCount: number;
  exposureSeriesCount: number;
  mismatchEventCount: number;
  latestReplay: string | null;
  missingArtifacts: string[];
  warnings: string[];
  verdict: "pass" | "warning" | "blocked";
}

function files(root: string): string[] {
  if (!existsSync(root)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    if (statSync(path).isDirectory()) output.push(...files(path));
    else output.push(path);
  }
  return output;
}

export function buildDualAccountReplayIndex(root = "k线数据分析/dual_account_replays"): DualAccountReplayIndex {
  const summaries = files(join(root, "replay_summaries")).filter((path) => path.endsWith(".json"));
  const bySymbol: Record<string, number> = {};
  const byTimeframe: Record<string, number> = {};
  const missingArtifacts: string[] = [];
  for (const path of summaries) {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as { symbol?: string; timeframe?: string; journalArtifact?: { path?: string }; equityArtifact?: { combinedEquityPath?: string }; exposureArtifact?: { hedgeRatioSeriesPath?: string }; mismatchArtifact?: { path?: string } };
    if (parsed.symbol) bySymbol[parsed.symbol] = (bySymbol[parsed.symbol] ?? 0) + 1;
    if (parsed.timeframe) byTimeframe[parsed.timeframe] = (byTimeframe[parsed.timeframe] ?? 0) + 1;
    for (const linked of [parsed.journalArtifact?.path, parsed.equityArtifact?.combinedEquityPath, parsed.exposureArtifact?.hedgeRatioSeriesPath, parsed.mismatchArtifact?.path]) {
      if (linked && !existsSync(linked)) missingArtifacts.push(linked);
    }
  }
  const index: DualAccountReplayIndex = {
    generatedAt: new Date().toISOString(),
    replayCount: summaries.length,
    bySymbol,
    byTimeframe,
    hedgeCycleJournalCount: files(join(root, "hedge_cycle_journals")).filter((path) => path.endsWith(".json")).length,
    equityCurveCount: files(join(root, "equity_curves")).filter((path) => path.endsWith(".json")).length,
    exposureSeriesCount: files(join(root, "exposure_series")).filter((path) => path.endsWith(".json")).length,
    mismatchEventCount: files(join(root, "mismatch_events")).filter((path) => path.endsWith(".json")).length,
    latestReplay: summaries.at(-1) ?? null,
    missingArtifacts,
    warnings: summaries.length === 0 ? ["dual_account_replay_missing"] : [],
    verdict: missingArtifacts.length > 0 ? "blocked" : summaries.length === 0 ? "warning" : "pass"
  };
  return index;
}

export function writeDualAccountReplayIndex(index = buildDualAccountReplayIndex(), outputPath = join(getKlineWorkspacePaths().indexesDir, "dual_account_replay_index.json")): DualAccountReplayIndex {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(index, null, 2)}\n`);
  return index;
}
