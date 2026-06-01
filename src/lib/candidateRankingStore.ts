import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";
import { summarizeCandidateRanking, type StrategyCandidate } from "./strategyCandidateRanking.ts";

export interface CandidateRankingArtifact {
  rankingId: string;
  createdAt: string;
  datasetId: string;
  strategyVersionId: string;
  candidateCount: number;
  topCandidates: Array<{ candidateId: string; totalScore: number; verdict: string }>;
  rejectedCount: number;
  rebateDependentCount: number;
  executionFragileCount: number;
  riskBudgetBreachCount: number;
  path: string;
  sha256: string;
  verdict: "needs_more_data" | "observe_only" | "paper_replay_candidate" | "reject";
}

function rankingDir(root = "data/research"): string {
  if (root.endsWith("candidate_rankings")) return root;
  return join(root, "candidate_rankings");
}

function artifactVerdict(candidates: StrategyCandidate[]): CandidateRankingArtifact["verdict"] {
  if (candidates.length === 0) return "needs_more_data";
  if (candidates.some((candidate) => candidate.verdict === "paper_replay_candidate")) return "paper_replay_candidate";
  if (candidates.every((candidate) => candidate.verdict === "reject")) return "reject";
  return "observe_only";
}

export function saveCandidateRanking(input: {
  datasetId: string;
  strategyVersionId: string;
  candidates: StrategyCandidate[];
  root?: string;
}): CandidateRankingArtifact {
  const dir = rankingDir(input.root);
  mkdirSync(dir, { recursive: true });
  const rankingId = `ranking_${input.datasetId.replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now()}`;
  const path = join(dir, `${rankingId}.json`);
  const summary = summarizeCandidateRanking(input.candidates);
  const payload = {
    rankingId,
    createdAt: new Date().toISOString(),
    datasetId: input.datasetId,
    strategyVersionId: input.strategyVersionId,
    candidateCount: input.candidates.length,
    topCandidates: input.candidates.slice(0, 5).map((candidate) => ({ candidateId: candidate.candidateId, totalScore: candidate.scoreComponents.totalScore, verdict: candidate.verdict })),
    rejectedCount: summary.rejected,
    rebateDependentCount: summary.rebateDependent,
    executionFragileCount: summary.executionFragile,
    riskBudgetBreachCount: summary.riskBudgetBreached,
    verdict: artifactVerdict(input.candidates),
    candidates: input.candidates
  };
  const content = `${JSON.stringify(payload, null, 2)}\n`;
  writeFileSync(path, content);
  return { ...payload, path, sha256: computeArtifactHash(content) };
}

export function loadCandidateRanking(path: string): CandidateRankingArtifact {
  const content = readFileSync(path, "utf8");
  const parsed = JSON.parse(content) as Omit<CandidateRankingArtifact, "path" | "sha256">;
  return { ...parsed, path, sha256: computeArtifactHash(content) };
}

export function listCandidateRankings(root = "data/research"): CandidateRankingArtifact[] {
  const dir = rankingDir(root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => loadCandidateRanking(join(dir, file)));
}

export function verifyCandidateRankingHash(artifact: CandidateRankingArtifact): boolean {
  return existsSync(artifact.path) && computeArtifactHash(readFileSync(artifact.path)) === artifact.sha256;
}

export function summarizeCandidateRankingArtifacts(artifacts: CandidateRankingArtifact[]): { count: number; rejectedCount: number; warningCount: number } {
  return {
    count: artifacts.length,
    rejectedCount: artifacts.filter((artifact) => artifact.verdict === "reject").length,
    warningCount: artifacts.filter((artifact) => !verifyCandidateRankingHash(artifact)).length
  };
}
