import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createHash } from "node:crypto";

export interface StrategyVersion {
  strategyId: string;
  strategyName: string;
  version: string;
  createdAt: string;
  logicHash: string;
  parameterSchemaHash: string;
  description: string;
  allowedRegimes: string[];
  blockedRegimes: string[];
  riskRules: string[];
  changeLog: string[];
  status: "draft" | "research" | "deprecated" | "rejected" | "paper_candidate";
}

interface StrategyVersionStore {
  versions: StrategyVersion[];
}

function readStore(path = "data/research/strategy_versions.json"): StrategyVersionStore {
  if (!existsSync(path)) return { versions: [] };
  return JSON.parse(readFileSync(path, "utf8")) as StrategyVersionStore;
}

function writeStore(store: StrategyVersionStore, path = "data/research/strategy_versions.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function computeStrategyLogicHash(logicDescription: string): string {
  return createHash("sha256").update(logicDescription).digest("hex");
}

export function computeParameterSchemaHash(schema: unknown): string {
  return createHash("sha256").update(JSON.stringify(schema)).digest("hex");
}

export function registerStrategyVersion(input: Omit<StrategyVersion, "createdAt"> & { registryPath?: string }): StrategyVersion {
  const version: StrategyVersion = {
    strategyId: input.strategyId,
    strategyName: input.strategyName,
    version: input.version,
    createdAt: new Date().toISOString(),
    logicHash: input.logicHash,
    parameterSchemaHash: input.parameterSchemaHash,
    description: input.description,
    allowedRegimes: input.allowedRegimes,
    blockedRegimes: input.blockedRegimes,
    riskRules: input.riskRules,
    changeLog: input.changeLog,
    status: input.status
  };
  const store = readStore(input.registryPath);
  const existing = store.versions.findIndex((item) => item.strategyId === version.strategyId && item.version === version.version);
  if (existing >= 0) store.versions[existing] = version;
  else store.versions.push(version);
  writeStore(store, input.registryPath);
  return version;
}

export function listStrategyVersions(registryPath?: string): StrategyVersion[] {
  return readStore(registryPath).versions;
}

export function compareStrategyVersions(left: StrategyVersion, right: StrategyVersion): { logicChanged: boolean; schemaChanged: boolean; versionChanged: boolean; warning: string | null } {
  const logicChanged = left.logicHash !== right.logicHash;
  const schemaChanged = left.parameterSchemaHash !== right.parameterSchemaHash;
  const versionChanged = left.version !== right.version;
  const warning = (logicChanged || schemaChanged) && !versionChanged ? "strategy_logic_changed_without_version_bump" : null;
  return { logicChanged, schemaChanged, versionChanged, warning };
}

export function markDeprecated(strategyId: string, version: string, registryPath?: string): StrategyVersion {
  const store = readStore(registryPath);
  const index = store.versions.findIndex((item) => item.strategyId === strategyId && item.version === version);
  if (index < 0) throw new Error(`Strategy version not found: ${strategyId}@${version}`);
  const updated = { ...store.versions[index]!, status: "deprecated" as const };
  store.versions[index] = updated;
  writeStore(store, registryPath);
  return updated;
}

export function assertVersionedStrategy(strategyId: string, version: string, registryPath?: string): StrategyVersion {
  const found = listStrategyVersions(registryPath).find((item) => item.strategyId === strategyId && item.version === version);
  if (!found) throw new Error("invalid_research_record: strategy version missing");
  return found;
}
