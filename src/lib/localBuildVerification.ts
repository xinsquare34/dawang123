import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type LocalBuildStepStatus = "not_run" | "pass" | "fail";
export type LocalBuildFinalVerdict = "unverified" | "partial" | "pass" | "fail";

export interface LocalBuildVerificationRecord {
  id: string;
  createdAt: string;
  nodeVersion: string;
  npmVersion: string;
  npmInstallStatus: LocalBuildStepStatus;
  typecheckStatus: LocalBuildStepStatus;
  buildStatus: LocalBuildStepStatus;
  devServerStatus: LocalBuildStepStatus;
  devServerUrl: string;
  userScreenshotRequired: boolean;
  userReportedErrors: string[];
  finalVerdict: LocalBuildFinalVerdict;
  notes: string[];
}

interface LocalBuildVerificationStore {
  records: LocalBuildVerificationRecord[];
}

const DEFAULT_PATH = "data/research/local_build_verification.json";

function readStore(path = DEFAULT_PATH): LocalBuildVerificationStore {
  if (!existsSync(path)) return { records: [] };
  return JSON.parse(readFileSync(path, "utf8")) as LocalBuildVerificationStore;
}

function writeStore(store: LocalBuildVerificationStore, path = DEFAULT_PATH): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

function computeVerdict(record: Omit<LocalBuildVerificationRecord, "finalVerdict">): LocalBuildFinalVerdict {
  const statuses = [record.npmInstallStatus, record.typecheckStatus, record.buildStatus, record.devServerStatus];
  if (statuses.includes("fail")) return "fail";
  if (record.buildStatus === "pass" && record.devServerStatus === "pass" && record.typecheckStatus === "pass") return "pass";
  if (statuses.some((status) => status === "pass")) return "partial";
  return "unverified";
}

export function createLocalBuildChecklist(input: {
  nodeVersion?: string;
  npmVersion?: string;
  devServerUrl?: string;
  notes?: string[];
  storagePath?: string;
} = {}): LocalBuildVerificationRecord {
  const draft = {
    id: `local_build_${Date.now()}`,
    createdAt: new Date().toISOString(),
    nodeVersion: input.nodeVersion ?? "unknown",
    npmVersion: input.npmVersion ?? "unknown",
    npmInstallStatus: "not_run" as const,
    typecheckStatus: "not_run" as const,
    buildStatus: "not_run" as const,
    devServerStatus: "not_run" as const,
    devServerUrl: input.devServerUrl ?? "",
    userScreenshotRequired: true,
    userReportedErrors: [],
    notes: input.notes ?? ["User must run npm verification locally."]
  };
  const record: LocalBuildVerificationRecord = { ...draft, finalVerdict: computeVerdict(draft) };
  const store = readStore(input.storagePath);
  store.records.push(record);
  writeStore(store, input.storagePath);
  return record;
}

export function updateLocalBuildStep(input: {
  id: string;
  step: "npmInstallStatus" | "typecheckStatus" | "buildStatus" | "devServerStatus";
  status: LocalBuildStepStatus;
  storagePath?: string;
  userReportedError?: string;
  devServerUrl?: string;
  note?: string;
}): LocalBuildVerificationRecord {
  const store = readStore(input.storagePath);
  const index = store.records.findIndex((record) => record.id === input.id);
  if (index < 0) throw new Error(`local build verification record not found: ${input.id}`);
  const current = store.records[index]!;
  const updatedDraft = {
    ...current,
    [input.step]: input.status,
    devServerUrl: input.devServerUrl ?? current.devServerUrl,
    userReportedErrors: input.userReportedError ? [...current.userReportedErrors, input.userReportedError] : current.userReportedErrors,
    notes: input.note ? [...current.notes, input.note] : current.notes
  };
  const updated: LocalBuildVerificationRecord = { ...updatedDraft, finalVerdict: computeVerdict(updatedDraft) };
  store.records[index] = updated;
  writeStore(store, input.storagePath);
  return updated;
}

export function summarizeLocalBuildVerification(record: LocalBuildVerificationRecord): {
  frontendBuildVerified: boolean;
  frontendDevVerified: boolean;
  finalVerdict: LocalBuildFinalVerdict;
  missingSteps: string[];
} {
  const missingSteps = [
    ["npm_install", record.npmInstallStatus],
    ["typecheck", record.typecheckStatus],
    ["build", record.buildStatus],
    ["dev_server", record.devServerStatus]
  ].filter(([, status]) => status !== "pass").map(([step]) => String(step));
  return {
    frontendBuildVerified: record.buildStatus === "pass",
    frontendDevVerified: record.devServerStatus === "pass",
    finalVerdict: record.finalVerdict,
    missingSteps
  };
}

export function assertBuildVerifiedBeforeUiPromotion(record: LocalBuildVerificationRecord): void {
  const summary = summarizeLocalBuildVerification(record);
  if (!summary.frontendBuildVerified || !summary.frontendDevVerified) {
    throw new Error("frontend_ui_readiness_incomplete: local build/dev verification not complete");
  }
}

export function listLocalBuildVerificationRecords(storagePath = DEFAULT_PATH): LocalBuildVerificationRecord[] {
  return readStore(storagePath).records;
}
