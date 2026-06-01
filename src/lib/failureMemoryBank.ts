import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type FailureMemoryCategory = "fake_breakout" | "low_liquidity" | "high_slippage" | "trend_reversal" | "panic_regime" | "range_chop" | "rebate_dependency" | "overfit" | "tca_fragile" | "data_quality" | "execution_delay" | "unknown";

export interface FailureMemory {
  failureId: string;
  createdAt: string;
  strategyName: string;
  strategyVersionId: string;
  datasetId: string;
  signalId?: string | undefined;
  trialId?: string | undefined;
  failureCategory: FailureMemoryCategory;
  severity: "low" | "medium" | "high" | "critical";
  description: string;
  evidence: string[];
  recommendedRuleUpdate: string;
  blockedRegimes: string[];
  linkedArtifacts: string[];
  status: "open" | "reviewed" | "incorporated" | "dismissed";
}

interface FailureMemoryStore {
  failures: FailureMemory[];
}

function readStore(path = "data/research/failure_memory.json"): FailureMemoryStore {
  if (!existsSync(path)) return { failures: [] };
  return JSON.parse(readFileSync(path, "utf8")) as FailureMemoryStore;
}

function writeStore(store: FailureMemoryStore, path = "data/research/failure_memory.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function recordFailure(input: Omit<FailureMemory, "failureId" | "createdAt" | "status"> & { failureId?: string | undefined; status?: FailureMemory["status"] | undefined; path?: string | undefined }): FailureMemory {
  const failure: FailureMemory = {
    ...input,
    failureId: input.failureId ?? `failure_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    status: input.status ?? "open"
  };
  const store = readStore(input.path);
  store.failures.push(failure);
  writeStore(store, input.path);
  return failure;
}

export function listFailuresByStrategy(strategyVersionId: string, path?: string): FailureMemory[] {
  return readStore(path).failures.filter((failure) => failure.strategyVersionId === strategyVersionId);
}

export function summarizeFailureCategories(failures: FailureMemory[]): Record<string, number> {
  const summary: Record<string, number> = {};
  for (const failure of failures) summary[failure.failureCategory] = (summary[failure.failureCategory] ?? 0) + 1;
  return summary;
}

export function suggestBlockedRegimesFromFailures(failures: FailureMemory[]): string[] {
  return [...new Set(failures.flatMap((failure) => failure.blockedRegimes))];
}

export function buildFailureMemoryReport(failures: FailureMemory[]): { total: number; openCount: number; criticalCount: number; categories: Record<string, number> } {
  return {
    total: failures.length,
    openCount: failures.filter((failure) => failure.status === "open").length,
    criticalCount: failures.filter((failure) => failure.severity === "critical").length,
    categories: summarizeFailureCategories(failures)
  };
}

function markFailure(path: string | undefined, failureId: string, status: FailureMemory["status"]): FailureMemory {
  const store = readStore(path);
  const index = store.failures.findIndex((failure) => failure.failureId === failureId);
  if (index < 0) throw new Error(`failure_not_found:${failureId}`);
  const updated = { ...store.failures[index]!, status };
  store.failures[index] = updated;
  writeStore(store, path);
  return updated;
}

export function markFailureReviewed(failureId: string, path?: string): FailureMemory {
  return markFailure(path, failureId, "reviewed");
}

export function markFailureIncorporated(failureId: string, path?: string): FailureMemory {
  return markFailure(path, failureId, "incorporated");
}
