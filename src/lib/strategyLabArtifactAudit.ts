import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import type { StrategyLabRunIndexEntry } from "./strategyLabResultIndex.ts";

export interface StrategyLabArtifactAuditReport {
  runId: string;
  hasDossierMd: boolean;
  hasDossierJson: boolean;
  hasMatrixArtifacts: boolean;
  hasCandidateRanking: boolean;
  hasPaperReplay: boolean;
  hasSignalRegistry: boolean;
  hasFailureMemory: boolean;
  artifactHashMismatches: string[];
  missingArtifacts: string[];
  forbiddenWordsFound: string[];
  verdict: "pass" | "warning" | "blocked";
}

const FORBIDDEN_WORDS = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"] as const;

function forbiddenWords(path: string): string[] {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  return FORBIDDEN_WORDS.filter((word) => new RegExp(`\\b${word}\\b`, "i").test(text));
}

function verifySummaryHash(summaryPath: string): boolean {
  if (!existsSync(summaryPath)) return false;
  try {
    const content = readFileSync(summaryPath, "utf8");
    const parsed = JSON.parse(content) as { sha256?: string };
    return !parsed.sha256 || parsed.sha256 === computeArtifactHash(content);
  } catch {
    return false;
  }
}

export function auditStrategyLabArtifacts(run: StrategyLabRunIndexEntry): StrategyLabArtifactAuditReport {
  const allPaths = [
    ...run.dossierMarkdownPaths,
    ...run.dossierJsonPaths,
    ...run.matrixPaths,
    ...run.candidateRankingPaths,
    ...run.paperReplaySummaryPaths
  ];
  const missingArtifacts = allPaths.filter((path) => !existsSync(path));
  const artifactHashMismatches = [
    ...run.paperReplaySummaryPaths.filter((path) => existsSync(path) && !verifySummaryHash(path))
  ];
  const forbiddenWordsFound = [...new Set(allPaths.flatMap((path) => forbiddenWords(path)))];
  const signalRegistryPath = join(run.rootPath, "signals.json");
  const failureMemoryPath = join(run.rootPath, "failure_memory.json");
  const hasSignalRegistry = existsSync(signalRegistryPath) || run.dossierJsonPaths.some((path) => {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as { signalRegistryBridge?: { recordedSignalCount?: number } };
      return (parsed.signalRegistryBridge?.recordedSignalCount ?? 0) >= 0;
    } catch {
      return false;
    }
  });
  const hasFailureMemory = existsSync(failureMemoryPath) || run.dossierJsonPaths.some((path) => {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as { failureMemoryBridge?: { recordedFailureCount?: number } };
      return (parsed.failureMemoryBridge?.recordedFailureCount ?? 0) >= 0;
    } catch {
      return false;
    }
  });
  const hasDossierMd = run.dossierMarkdownPaths.length > 0;
  const hasDossierJson = run.dossierJsonPaths.length > 0;
  const hasMatrixArtifacts = run.matrixPaths.length > 0;
  const hasCandidateRanking = run.candidateRankingPaths.length > 0;
  const hasPaperReplay = run.paperReplaySummaryPaths.length > 0;
  const warningMissing = [
    ...(!hasDossierMd ? ["dossier_md_missing"] : []),
    ...(!hasDossierJson ? ["dossier_json_missing"] : []),
    ...(!hasMatrixArtifacts ? ["matrix_artifacts_missing"] : []),
    ...(!hasCandidateRanking ? ["candidate_ranking_missing"] : []),
    ...(!hasPaperReplay ? ["paper_replay_missing"] : []),
    ...(!hasSignalRegistry ? ["signal_registry_missing"] : []),
    ...(!hasFailureMemory ? ["failure_memory_missing"] : [])
  ];
  return {
    runId: run.runId,
    hasDossierMd,
    hasDossierJson,
    hasMatrixArtifacts,
    hasCandidateRanking,
    hasPaperReplay,
    hasSignalRegistry,
    hasFailureMemory,
    artifactHashMismatches,
    missingArtifacts: [...missingArtifacts, ...warningMissing],
    forbiddenWordsFound,
    verdict: forbiddenWordsFound.length > 0 || artifactHashMismatches.length > 0 ? "blocked" : warningMissing.length > 0 || missingArtifacts.length > 0 ? "warning" : "pass"
  };
}
