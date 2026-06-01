import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";

export type MatrixArtifactType = "stoploss" | "takeprofit" | "trailing_stop" | "time_stop" | "position_sizing" | "fee_rebate" | "fake_breakout";

export interface MatrixArtifactRecord {
  matrixId: string;
  matrixType: MatrixArtifactType;
  datasetId: string;
  strategyVersionId: string;
  createdAt: string;
  path: string;
  sha256: string;
  summary: string;
  verdict: string;
  warnings: string[];
}

function matrixDir(root = "data/research"): string {
  if (root.endsWith("matrix_results")) return root;
  return join(root, "matrices");
}

function safePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function saveMatrixResult(input: {
  matrixType: MatrixArtifactType;
  datasetId: string;
  strategyVersionId: string;
  result: unknown;
  verdict?: string;
  warnings?: string[];
  summary?: string;
  root?: string;
}): MatrixArtifactRecord {
  const dir = matrixDir(input.root);
  mkdirSync(dir, { recursive: true });
  const matrixId = `matrix_${input.matrixType}_${safePart(input.datasetId)}_${Date.now()}`;
  const path = join(dir, `${matrixId}.json`);
  const artifact = {
    matrixId,
    matrixType: input.matrixType,
    datasetId: input.datasetId,
    strategyVersionId: input.strategyVersionId,
    createdAt: new Date().toISOString(),
    summary: input.summary ?? `${input.matrixType} matrix result`,
    verdict: input.verdict ?? "not_classified",
    warnings: input.warnings ?? [],
    result: input.result
  };
  const content = `${JSON.stringify(artifact, null, 2)}\n`;
  writeFileSync(path, content);
  return { matrixId, matrixType: input.matrixType, datasetId: input.datasetId, strategyVersionId: input.strategyVersionId, createdAt: artifact.createdAt, path, sha256: computeArtifactHash(content), summary: artifact.summary, verdict: artifact.verdict, warnings: artifact.warnings };
}

export function loadMatrixResult(path: string): { record: MatrixArtifactRecord; result: unknown } {
  const content = readFileSync(path, "utf8");
  const parsed = JSON.parse(content) as MatrixArtifactRecord & { result: unknown };
  return {
    record: { matrixId: parsed.matrixId, matrixType: parsed.matrixType, datasetId: parsed.datasetId, strategyVersionId: parsed.strategyVersionId, createdAt: parsed.createdAt, path, sha256: computeArtifactHash(content), summary: parsed.summary, verdict: parsed.verdict, warnings: parsed.warnings },
    result: parsed.result
  };
}

export function listMatrixResults(root = "data/research"): MatrixArtifactRecord[] {
  const dir = matrixDir(root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => loadMatrixResult(join(dir, file)).record);
}

export function verifyMatrixHash(record: MatrixArtifactRecord): boolean {
  return existsSync(record.path) && computeArtifactHash(readFileSync(record.path)) === record.sha256;
}

export function summarizeMatrixArtifacts(records: MatrixArtifactRecord[]): { count: number; byType: Record<string, number>; warnings: string[] } {
  const byType: Record<string, number> = {};
  const warnings: string[] = [];
  for (const record of records) {
    byType[record.matrixType] = (byType[record.matrixType] ?? 0) + 1;
    if (!verifyMatrixHash(record)) warnings.push(`matrix_hash_mismatch:${basename(record.path)}`);
  }
  return { count: records.length, byType, warnings };
}

export function ensureMatrixDirectory(root = "data/research"): void {
  mkdirSync(dirname(join(matrixDir(root), "placeholder")), { recursive: true });
}
