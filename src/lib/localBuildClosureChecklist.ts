import { existsSync, readFileSync } from "node:fs";
import type { LocalBuildVerificationRecord } from "./localBuildVerification.ts";
import { listLocalBuildVerificationRecords } from "./localBuildVerification.ts";

export interface LocalBuildClosureChecklist {
  nodeVersionRecorded: boolean;
  npmVersionRecorded: boolean;
  npmInstallRecorded: boolean;
  typecheckRecorded: boolean;
  buildRecorded: boolean;
  devRecorded: boolean;
  frontendVerifiedByUser: boolean;
  uiReadiness: "incomplete" | "verified_by_user_report";
  warnings: string[];
  blockingReasons: string[];
}

function latestRecord(storagePath?: string): LocalBuildVerificationRecord | null {
  const records = listLocalBuildVerificationRecords(storagePath);
  return records.at(-1) ?? null;
}

export function buildLocalBuildClosureChecklist(input: { record?: LocalBuildVerificationRecord | null; storagePath?: string } = {}): LocalBuildClosureChecklist {
  const record = input.record ?? latestRecord(input.storagePath);
  const warnings: string[] = [];
  if (!record) warnings.push("local_build_verification_missing");
  const frontendVerifiedByUser = record?.buildStatus === "pass" && record.devServerStatus === "pass";
  if (!frontendVerifiedByUser) warnings.push("frontend_build_dev_unverified");
  return {
    nodeVersionRecorded: Boolean(record?.nodeVersion && record.nodeVersion !== "unknown"),
    npmVersionRecorded: Boolean(record?.npmVersion && record.npmVersion !== "unknown"),
    npmInstallRecorded: record?.npmInstallStatus === "pass",
    typecheckRecorded: record?.typecheckStatus === "pass",
    buildRecorded: record?.buildStatus === "pass",
    devRecorded: record?.devServerStatus === "pass",
    frontendVerifiedByUser,
    uiReadiness: frontendVerifiedByUser ? "verified_by_user_report" : "incomplete",
    warnings,
    blockingReasons: []
  };
}

export function buildLocalBuildClosureChecklistFromPath(storagePath = "data/research/local_build_verification.json"): LocalBuildClosureChecklist {
  if (!existsSync(storagePath)) return buildLocalBuildClosureChecklist({ record: null });
  const parsed = JSON.parse(readFileSync(storagePath, "utf8")) as { records?: LocalBuildVerificationRecord[] };
  return buildLocalBuildClosureChecklist({ record: parsed.records?.at(-1) ?? null });
}

export function summarizeLocalBuildClosureChecklist(checklist: LocalBuildClosureChecklist): string {
  return checklist.frontendVerifiedByUser
    ? "frontend verified by user report"
    : `ui readiness incomplete; warnings=${checklist.warnings.join(",") || "none"}`;
}
