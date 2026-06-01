import type { LocalBuildStepStatus, LocalBuildVerificationRecord } from "./localBuildVerification.ts";
import { listLocalBuildVerificationRecords } from "./localBuildVerification.ts";

export interface LocalBuildGateStatus {
  npmInstallStatus: LocalBuildStepStatus;
  typecheckStatus: LocalBuildStepStatus;
  buildStatus: LocalBuildStepStatus;
  devServerStatus: LocalBuildStepStatus;
  frontendBuildVerified: boolean;
  frontendDevVerified: boolean;
  blockingReasons: string[];
  warnings: string[];
  verdict: "unverified" | "partial" | "verified" | "failed";
  verificationSource: "none" | "verified_by_user_report";
}

export function evaluateLocalBuildGate(record?: LocalBuildVerificationRecord | null): LocalBuildGateStatus {
  if (!record) {
    return {
      npmInstallStatus: "not_run",
      typecheckStatus: "not_run",
      buildStatus: "not_run",
      devServerStatus: "not_run",
      frontendBuildVerified: false,
      frontendDevVerified: false,
      blockingReasons: [],
      warnings: ["local_build_verification_missing"],
      verdict: "unverified",
      verificationSource: "none"
    };
  }
  const statuses = [record.npmInstallStatus, record.typecheckStatus, record.buildStatus, record.devServerStatus];
  const blockingReasons = statuses.includes("fail") ? ["local_build_step_failed"] : [];
  const warnings = [
    ...(record.buildStatus !== "pass" ? ["frontend_build_incomplete"] : []),
    ...(record.devServerStatus !== "pass" ? ["frontend_dev_incomplete"] : [])
  ];
  const verified = record.npmInstallStatus === "pass" && record.typecheckStatus === "pass" && record.buildStatus === "pass" && record.devServerStatus === "pass";
  return {
    npmInstallStatus: record.npmInstallStatus,
    typecheckStatus: record.typecheckStatus,
    buildStatus: record.buildStatus,
    devServerStatus: record.devServerStatus,
    frontendBuildVerified: record.buildStatus === "pass",
    frontendDevVerified: record.devServerStatus === "pass",
    blockingReasons,
    warnings,
    verdict: blockingReasons.length > 0 ? "failed" : verified ? "verified" : statuses.some((status) => status === "pass") ? "partial" : "unverified",
    verificationSource: verified ? "verified_by_user_report" : "none"
  };
}

export function getLatestLocalBuildGateStatus(path?: string): LocalBuildGateStatus {
  return evaluateLocalBuildGate(listLocalBuildVerificationRecords(path).at(-1));
}
