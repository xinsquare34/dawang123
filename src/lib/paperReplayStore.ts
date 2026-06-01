import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import type { PaperReplayResult } from "./paperReplayClock.ts";

export interface PaperReplayArtifact {
  replayId: string;
  datasetId: string;
  strategyCandidateId: string;
  createdAt: string;
  replaySeriesPath: string;
  signalsPath: string;
  failuresPath: string;
  tradeJournalPath: string;
  summaryPath: string;
  sha256: string;
  signalCount: number;
  failureCount: number;
  tradeCount: number;
  verdict: PaperReplayResult["verdict"];
}

function replayDir(root = "data/research", replayId: string): string {
  if (root.endsWith("paper_replays")) return join(root, replayId);
  return join(root, "paper_replays", replayId);
}

function writeJson(path: string, value: unknown): string {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  writeFileSync(path, content);
  return computeArtifactHash(content);
}

export function savePaperReplayResult(input: { result: PaperReplayResult; root?: string }): PaperReplayArtifact {
  const dir = replayDir(input.root, input.result.replayId);
  mkdirSync(dir, { recursive: true });
  const replaySeriesPath = join(dir, "replay_series.json");
  const signalsPath = join(dir, "signals.json");
  const failuresPath = join(dir, "failures.json");
  const tradeJournalPath = join(dir, "trade_journal.json");
  writeJson(replaySeriesPath, input.result.replaySeries);
  writeJson(signalsPath, input.result.signals);
  writeJson(failuresPath, input.result.failureMemories);
  writeJson(tradeJournalPath, input.result.tradeJournal);
  const summary = {
    replayId: input.result.replayId,
    datasetId: input.result.datasetId,
    strategyCandidateId: input.result.strategyCandidateId,
    createdAt: new Date().toISOString(),
    replaySeriesPath,
    signalsPath,
    failuresPath,
    tradeJournalPath,
    signalCount: input.result.signals.length,
    failureCount: input.result.failureMemories.length,
    tradeCount: input.result.tradeJournal.length,
    verdict: input.result.verdict,
    paperMetrics: input.result.paperMetrics,
    backtestComparison: input.result.backtestComparison
  };
  const summaryPath = join(dir, "summary.json");
  const sha256 = writeJson(summaryPath, summary);
  return { replayId: input.result.replayId, datasetId: input.result.datasetId, strategyCandidateId: input.result.strategyCandidateId, createdAt: summary.createdAt, replaySeriesPath, signalsPath, failuresPath, tradeJournalPath, summaryPath, sha256, signalCount: input.result.signals.length, failureCount: input.result.failureMemories.length, tradeCount: input.result.tradeJournal.length, verdict: input.result.verdict };
}

export function loadPaperReplayResult(summaryPath: string): PaperReplayArtifact {
  const content = readFileSync(summaryPath, "utf8");
  const parsed = JSON.parse(content) as Omit<PaperReplayArtifact, "summaryPath" | "sha256">;
  return { ...parsed, summaryPath, sha256: computeArtifactHash(content) };
}

export function verifyPaperReplayHash(artifact: PaperReplayArtifact): boolean {
  return existsSync(artifact.summaryPath) && computeArtifactHash(readFileSync(artifact.summaryPath)) === artifact.sha256;
}

export function summarizePaperReplayArtifact(artifact: PaperReplayArtifact): { signalCount: number; failureCount: number; tradeCount: number; hashVerified: boolean; verdict: string } {
  return { signalCount: artifact.signalCount, failureCount: artifact.failureCount, tradeCount: artifact.tradeCount, hashVerified: verifyPaperReplayHash(artifact), verdict: artifact.verdict };
}
