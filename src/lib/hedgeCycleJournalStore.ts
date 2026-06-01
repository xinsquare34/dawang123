import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import type { HedgeCycle } from "./hedgeCycle.ts";

export interface HedgeCycleJournalArtifact {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  path: string;
  sha256: string;
  hedgeCycleCount: number;
  winCount: number;
  lossCount: number;
  breakevenCount: number;
  invalidCount: number;
  totalNetPnl: number;
  verdict: "pass" | "warning" | "blocked";
}

export function saveHedgeCycleJournal(input: { replayId: string; datasetVersionId: string; symbol: string; timeframe: string; cycles: HedgeCycle[]; root?: string }): HedgeCycleJournalArtifact {
  const root = input.root ?? "k线数据分析/dual_account_replays/hedge_cycle_journals";
  const path = join(root, `${input.replayId}_hedge_cycles.json`);
  const content = `${JSON.stringify(input.cycles, null, 2)}\n`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return summarizeHedgeCycleJournal({ replayId: input.replayId, datasetVersionId: input.datasetVersionId, symbol: input.symbol, timeframe: input.timeframe, path, sha256: computeArtifactHash(content), cycles: input.cycles });
}

export function loadHedgeCycleJournal(path: string): HedgeCycle[] {
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, "utf8")) as HedgeCycle[];
}

export function verifyHedgeCycleJournalHash(artifact: HedgeCycleJournalArtifact): boolean {
  return existsSync(artifact.path) && computeArtifactHash(readFileSync(artifact.path)) === artifact.sha256;
}

export function summarizeHedgeCycleJournal(input: { replayId: string; datasetVersionId: string; symbol: string; timeframe: string; path: string; sha256: string; cycles: HedgeCycle[] }): HedgeCycleJournalArtifact {
  const winCount = input.cycles.filter((cycle) => cycle.cycleVerdict === "win").length;
  const lossCount = input.cycles.filter((cycle) => cycle.cycleVerdict === "loss").length;
  const breakevenCount = input.cycles.filter((cycle) => cycle.cycleVerdict === "breakeven").length;
  const invalidCount = input.cycles.filter((cycle) => cycle.cycleVerdict === "invalid" || cycle.cycleVerdict === "blocked").length;
  return {
    replayId: input.replayId,
    datasetVersionId: input.datasetVersionId,
    symbol: input.symbol,
    timeframe: input.timeframe,
    path: input.path,
    sha256: input.sha256,
    hedgeCycleCount: input.cycles.length,
    winCount,
    lossCount,
    breakevenCount,
    invalidCount,
    totalNetPnl: input.cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    verdict: invalidCount > 0 ? "blocked" : input.cycles.length === 0 ? "warning" : "pass"
  };
}
