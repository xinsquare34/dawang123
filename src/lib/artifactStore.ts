import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { createHash } from "node:crypto";

export type ResearchArtifactType = "strategy_report" | "batch_report" | "tca_report" | "replay_export" | "json";

export interface ResearchArtifactRecord {
  artifactId: string;
  type: ResearchArtifactType;
  createdAt: string;
  path: string;
  sha256: string;
  linkedExperimentId: string | null;
  linkedStrategyVersion: string | null;
  summary: string;
}

function ensureResearchDirs(root = "data/research"): void {
  for (const dir of ["reports", "batch_reports", "tca_reports", "replay_exports"]) {
    mkdirSync(join(root, dir), { recursive: true });
  }
}

export function computeArtifactHash(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function recordFor(input: {
  type: ResearchArtifactType;
  path: string;
  content: string;
  linkedExperimentId?: string | null | undefined;
  linkedStrategyVersion?: string | null | undefined;
  summary: string;
}): ResearchArtifactRecord {
  const sha256 = computeArtifactHash(input.content);
  return {
    artifactId: `artifact_${sha256.slice(0, 16)}`,
    type: input.type,
    createdAt: new Date().toISOString(),
    path: input.path,
    sha256,
    linkedExperimentId: input.linkedExperimentId ?? null,
    linkedStrategyVersion: input.linkedStrategyVersion ?? null,
    summary: input.summary
  };
}

export function saveMarkdownReport(input: {
  markdown: string;
  filename: string;
  linkedExperimentId?: string | null | undefined;
  linkedStrategyVersion?: string | null | undefined;
  root?: string | undefined;
  summary?: string | undefined;
}): ResearchArtifactRecord {
  const root = input.root ?? "data/research";
  ensureResearchDirs(root);
  const path = join(root, "reports", input.filename.endsWith(".md") ? input.filename : `${input.filename}.md`);
  writeFileSync(path, input.markdown);
  return recordFor({
    type: "strategy_report",
    path,
    content: input.markdown,
    linkedExperimentId: input.linkedExperimentId,
    linkedStrategyVersion: input.linkedStrategyVersion,
    summary: input.summary ?? "strategy judgment report"
  });
}

export function saveJsonArtifact(input: {
  artifact: unknown;
  filename: string;
  type?: ResearchArtifactType | undefined;
  linkedExperimentId?: string | null | undefined;
  linkedStrategyVersion?: string | null | undefined;
  root?: string | undefined;
  summary?: string | undefined;
}): ResearchArtifactRecord {
  const root = input.root ?? "data/research";
  ensureResearchDirs(root);
  const folder = input.type === "batch_report" ? "batch_reports" : input.type === "tca_report" ? "tca_reports" : input.type === "replay_export" ? "replay_exports" : "reports";
  const path = join(root, folder, input.filename.endsWith(".json") ? input.filename : `${input.filename}.json`);
  const content = `${JSON.stringify(input.artifact, null, 2)}\n`;
  writeFileSync(path, content);
  return recordFor({
    type: input.type ?? "json",
    path,
    content,
    linkedExperimentId: input.linkedExperimentId,
    linkedStrategyVersion: input.linkedStrategyVersion,
    summary: input.summary ?? "json artifact"
  });
}

export function listArtifacts(root = "data/research"): ResearchArtifactRecord[] {
  ensureResearchDirs(root);
  const records: ResearchArtifactRecord[] = [];
  for (const folder of ["reports", "batch_reports", "tca_reports", "replay_exports"]) {
    const dir = join(root, folder);
    for (const file of readdirSync(dir)) {
      const path = join(dir, file);
      if (!statSync(path).isFile()) continue;
      const content = readFileSync(path);
      records.push({
        artifactId: `artifact_${computeArtifactHash(content).slice(0, 16)}`,
        type: folder === "batch_reports" ? "batch_report" : folder === "tca_reports" ? "tca_report" : folder === "replay_exports" ? "replay_export" : file.endsWith(".md") ? "strategy_report" : "json",
        createdAt: new Date(0).toISOString(),
        path,
        sha256: computeArtifactHash(content),
        linkedExperimentId: null,
        linkedStrategyVersion: null,
        summary: basename(path)
      });
    }
  }
  return records;
}

export function getArtifactById(artifactId: string, root = "data/research"): ResearchArtifactRecord | null {
  return listArtifacts(root).find((artifact) => artifact.artifactId === artifactId) ?? null;
}

export function ensureArtifactPathWritable(path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  if (existsSync(path) && !statSync(path).isFile()) throw new Error("artifact path is not a file");
}
