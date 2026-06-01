import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createHash } from "node:crypto";

export interface ExperimentRecord {
  experimentId: string;
  createdAt: string;
  researcher: "local_user" | "codex" | "unknown";
  strategyName: string;
  strategyVersion: string;
  datasetIds: string[];
  timeframes: string[];
  parameterSetHash: string;
  parameterSetSummary: string;
  testedParameterCount: number;
  randomSeed: number;
  validationMethod: string;
  walkForwardConfig: Record<string, number | string | boolean>;
  permutationConfig: Record<string, number | string | boolean>;
  costModelConfig: Record<string, number | string | boolean>;
  resultSummary: string;
  verdict: "draft" | "pass" | "reject" | "unreproducible" | "warning";
  artifactPaths: string[];
  notes: string[];
}

export interface ExperimentRegistryStore {
  experiments: ExperimentRecord[];
}

function readStore(path = "data/research/experiments.json"): ExperimentRegistryStore {
  if (!existsSync(path)) return { experiments: [] };
  return JSON.parse(readFileSync(path, "utf8")) as ExperimentRegistryStore;
}

function writeStore(store: ExperimentRegistryStore, path = "data/research/experiments.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function computeParameterSetHash(parameterSet: unknown): string {
  return createHash("sha256").update(JSON.stringify(parameterSet, Object.keys(parameterSet as object).sort())).digest("hex");
}

export function createExperiment(input: Omit<ExperimentRecord, "experimentId" | "createdAt" | "parameterSetHash" | "parameterSetSummary" | "resultSummary" | "verdict" | "artifactPaths"> & {
  parameterSet: unknown;
  registryPath?: string;
}): ExperimentRecord {
  const parameterSetHash = computeParameterSetHash(input.parameterSet);
  const store = readStore(input.registryPath);
  const experiment: ExperimentRecord = {
    experimentId: `exp_${parameterSetHash.slice(0, 12)}_${Date.now()}_${store.experiments.length}`,
    createdAt: new Date().toISOString(),
    researcher: input.researcher,
    strategyName: input.strategyName,
    strategyVersion: input.strategyVersion,
    datasetIds: input.datasetIds,
    timeframes: input.timeframes,
    parameterSetHash,
    parameterSetSummary: JSON.stringify(input.parameterSet),
    testedParameterCount: input.testedParameterCount,
    randomSeed: input.randomSeed,
    validationMethod: input.validationMethod,
    walkForwardConfig: input.walkForwardConfig,
    permutationConfig: input.permutationConfig,
    costModelConfig: input.costModelConfig,
    resultSummary: "",
    verdict: "draft",
    artifactPaths: [],
    notes: input.notes
  };
  store.experiments.push(experiment);
  writeStore(store, input.registryPath);
  return experiment;
}

export function recordExperimentResult(input: {
  experimentId: string;
  resultSummary: string;
  verdict: ExperimentRecord["verdict"];
  artifactPaths?: string[];
  registryPath?: string;
}): ExperimentRecord {
  const store = readStore(input.registryPath);
  const index = store.experiments.findIndex((experiment) => experiment.experimentId === input.experimentId);
  if (index < 0) throw new Error(`Experiment not found: ${input.experimentId}`);
  const current = store.experiments[index]!;
  const updated = { ...current, resultSummary: input.resultSummary, verdict: input.verdict, artifactPaths: input.artifactPaths ?? current.artifactPaths };
  store.experiments[index] = updated;
  writeStore(store, input.registryPath);
  return updated;
}

export function listExperiments(registryPath?: string): ExperimentRecord[] {
  return readStore(registryPath).experiments;
}

export function getExperimentById(experimentId: string, registryPath?: string): ExperimentRecord | null {
  return listExperiments(registryPath).find((experiment) => experiment.experimentId === experimentId) ?? null;
}

export function detectDuplicateExperiment(candidate: ExperimentRecord, registryPath?: string): boolean {
  return listExperiments(registryPath).some(
    (experiment) =>
      experiment.experimentId !== candidate.experimentId &&
      experiment.strategyName === candidate.strategyName &&
      experiment.strategyVersion === candidate.strategyVersion &&
      experiment.parameterSetHash === candidate.parameterSetHash &&
      experiment.datasetIds.join("|") === candidate.datasetIds.join("|")
  );
}

export function detectTooManyTrialsWarning(input: {
  strategyName: string;
  threshold: number;
  registryPath?: string;
}): boolean {
  return listExperiments(input.registryPath).filter((experiment) => experiment.strategyName === input.strategyName).length > input.threshold;
}

export function assertExperimentRecorded(experimentId: string | null | undefined, registryPath?: string): void {
  if (!experimentId || !getExperimentById(experimentId, registryPath)) {
    throw new Error("unreproducible: experiment record missing");
  }
}
