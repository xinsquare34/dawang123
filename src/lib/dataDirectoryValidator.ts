import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export interface DataDirectoryValidationReport {
  userOfflineDirExists: boolean;
  researchDirExists: boolean;
  strategyLabRunsDirExists: boolean;
  artifactsDirExists: boolean;
  matricesDirExists: boolean;
  candidateRankingsDirExists: boolean;
  paperReplaysDirExists: boolean;
  missingDirectories: string[];
  createdDirectories: string[];
  verdict: "pass" | "warning";
}

const REQUIRED_DIRECTORIES = [
  "data/user_offline",
  "data/research",
  "data/research/strategy_lab_runs",
  "data/research/matrices",
  "data/research/candidate_rankings",
  "data/research/paper_replays",
  "data/research/reports",
  "data/research/artifacts"
] as const;

function directoryPath(root: string, relative: string): string {
  return join(root, relative);
}

export function validateDataDirectories(root = "."): DataDirectoryValidationReport {
  const missingDirectories = REQUIRED_DIRECTORIES
    .map((relative) => directoryPath(root, relative))
    .filter((path) => !existsSync(path));
  return {
    userOfflineDirExists: existsSync(directoryPath(root, "data/user_offline")),
    researchDirExists: existsSync(directoryPath(root, "data/research")),
    strategyLabRunsDirExists: existsSync(directoryPath(root, "data/research/strategy_lab_runs")),
    artifactsDirExists: existsSync(directoryPath(root, "data/research/artifacts")),
    matricesDirExists: existsSync(directoryPath(root, "data/research/matrices")),
    candidateRankingsDirExists: existsSync(directoryPath(root, "data/research/candidate_rankings")),
    paperReplaysDirExists: existsSync(directoryPath(root, "data/research/paper_replays")),
    missingDirectories,
    createdDirectories: [],
    verdict: missingDirectories.length === 0 ? "pass" : "warning"
  };
}

export function ensureResearchDirectories(root = "."): DataDirectoryValidationReport {
  const before = validateDataDirectories(root);
  const createdDirectories: string[] = [];
  for (const path of before.missingDirectories) {
    mkdirSync(path, { recursive: true });
    createdDirectories.push(path);
  }
  const after = validateDataDirectories(root);
  return { ...after, createdDirectories };
}

export function summarizeDataDirectoryStatus(report: DataDirectoryValidationReport): string {
  if (report.verdict === "pass") return "data directories complete";
  return `missing=${report.missingDirectories.length}; created=${report.createdDirectories.length}`;
}
