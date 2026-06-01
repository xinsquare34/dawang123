import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { computeArtifactHash, listArtifacts, type ResearchArtifactRecord } from "./artifactStore.ts";

export interface ArtifactRecord {
  artifactId: string;
  type: string;
  path: string;
  sha256: string;
  createdAt: string;
  linkedExperimentId: string | null;
  linkedRunId: string | null;
  linkedStrategyVersionId: string | null;
  linkedDatasetIds: string[];
  summary: string;
  integrityVerified: boolean;
}

export interface ArtifactManifestIndex {
  artifacts: ArtifactRecord[];
  createdAt: string;
  updatedAt: string;
  totalCount: number;
  byType: Record<string, number>;
  byExperiment: Record<string, number>;
  byStrategyVersion: Record<string, number>;
  integrityStatus: "verified" | "missing_artifacts" | "hash_mismatch";
}

function toRecord(record: ResearchArtifactRecord): ArtifactRecord {
  return {
    artifactId: record.artifactId,
    type: record.type,
    path: record.path,
    sha256: record.sha256,
    createdAt: record.createdAt,
    linkedExperimentId: record.linkedExperimentId,
    linkedRunId: null,
    linkedStrategyVersionId: record.linkedStrategyVersion,
    linkedDatasetIds: [],
    summary: record.summary,
    integrityVerified: verifyArtifactIntegrity(record.path, record.sha256)
  };
}

export function verifyArtifactIntegrity(path: string, expectedSha256: string): boolean {
  if (!existsSync(path)) return false;
  return computeArtifactHash(readFileSync(path)) === expectedSha256;
}

export function detectMissingArtifacts(records: ArtifactRecord[]): ArtifactRecord[] {
  return records.filter((record) => !existsSync(record.path));
}

export function detectHashMismatch(records: ArtifactRecord[]): ArtifactRecord[] {
  return records.filter((record) => existsSync(record.path) && !verifyArtifactIntegrity(record.path, record.sha256));
}

export function buildArtifactManifestIndex(input: {
  root?: string;
  records?: ResearchArtifactRecord[];
  manifestPath?: string;
} = {}): ArtifactManifestIndex {
  const artifacts = (input.records ?? listArtifacts(input.root)).map(toRecord);
  const byType: Record<string, number> = {};
  const byExperiment: Record<string, number> = {};
  const byStrategyVersion: Record<string, number> = {};
  for (const artifact of artifacts) {
    byType[artifact.type] = (byType[artifact.type] ?? 0) + 1;
    if (artifact.linkedExperimentId) byExperiment[artifact.linkedExperimentId] = (byExperiment[artifact.linkedExperimentId] ?? 0) + 1;
    if (artifact.linkedStrategyVersionId) byStrategyVersion[artifact.linkedStrategyVersionId] = (byStrategyVersion[artifact.linkedStrategyVersionId] ?? 0) + 1;
  }
  const missing = detectMissingArtifacts(artifacts);
  const mismatch = detectHashMismatch(artifacts);
  const index: ArtifactManifestIndex = {
    artifacts,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    totalCount: artifacts.length,
    byType,
    byExperiment,
    byStrategyVersion,
    integrityStatus: missing.length > 0 ? "missing_artifacts" : mismatch.length > 0 ? "hash_mismatch" : "verified"
  };
  if (input.manifestPath) {
    mkdirSync(dirname(input.manifestPath), { recursive: true });
    writeFileSync(input.manifestPath, `${JSON.stringify(index, null, 2)}\n`);
  }
  return index;
}

export function queryArtifactsByExperiment(index: ArtifactManifestIndex, experimentId: string): ArtifactRecord[] {
  return index.artifacts.filter((artifact) => artifact.linkedExperimentId === experimentId);
}

export function queryArtifactsByStrategyVersion(index: ArtifactManifestIndex, strategyVersionId: string): ArtifactRecord[] {
  return index.artifacts.filter((artifact) => artifact.linkedStrategyVersionId === strategyVersionId);
}
