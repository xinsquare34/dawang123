import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { triageCandidateResults, type CandidateTriageReport } from "./candidateResultTriage.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import type { StrategyCandidate } from "./strategyCandidateRanking.ts";

export interface PublicKlineCandidateTriageSummary extends CandidateTriageReport {
  sourceFiles: string[];
}

export function buildPublicKlineCandidateTriageSummary(projectRoot = "."): PublicKlineCandidateTriageSummary {
  const dir = getKlineWorkspacePaths(projectRoot).candidateRankingsDir;
  const files = existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => join(dir, file)) : [];
  const candidates = files.flatMap((path) => {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as { candidates?: StrategyCandidate[] };
    return parsed.candidates ?? [];
  });
  const report = triageCandidateResults(candidates, { hasRealData: true, hasPaperReplay: true });
  return { ...report, sourceFiles: files };
}

export function savePublicKlineCandidateTriageSummary(summary: PublicKlineCandidateTriageSummary, projectRoot = "."): string {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "public_kline_candidate_triage_summary.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(summary, null, 2)}\n`);
  return path;
}
