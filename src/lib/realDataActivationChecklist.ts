import { existsSync, readFileSync } from "node:fs";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { scoreRealDataReadiness } from "./realDataReadiness.ts";
import { auditTimeSeriesIntegrity } from "./timeSeriesIntegrity.ts";
import { buildUserOfflineDataCatalog } from "./userOfflineDataCatalog.ts";
import { validateUserOfflineDataPair } from "./userOfflineDataIntake.ts";
import type { LocalBuildVerificationRecord } from "./localBuildVerification.ts";
import { summarizeLocalBuildVerification } from "./localBuildVerification.ts";

export interface RealDataActivationChecklist {
  hasCsv: boolean;
  hasMeta: boolean;
  csvSchemaValid: boolean;
  metaValid: boolean;
  noSensitiveFields: boolean;
  timeIntegrityPass: boolean;
  dataQualityPass: boolean;
  readinessScore: number;
  catalogReady: boolean;
  localBuildRecorded: boolean;
  safetyAuditPass: boolean;
  researchAuditPass: boolean;
  readyForSingleRun: boolean;
  readyForBatchRun: boolean;
  blockingReasons: string[];
  warnings: string[];
}

export function buildRealDataActivationChecklist(input: {
  csvPath?: string;
  metaPath?: string;
  userOfflineDir?: string;
  localBuildRecord?: LocalBuildVerificationRecord | null;
  safetyAuditPass?: boolean;
  researchAuditPass?: boolean;
} = {}): RealDataActivationChecklist {
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  const hasCsv = Boolean(input.csvPath && existsSync(input.csvPath));
  const hasMeta = Boolean(input.metaPath && existsSync(input.metaPath));
  let csvSchemaValid = false;
  let metaValid = false;
  let noSensitiveFields = true;
  let timeIntegrityPass = false;
  let dataQualityPass = false;
  let readinessScore = 0;
  let readyForSingleRun = false;
  if (input.csvPath && input.metaPath) {
    const intake = validateUserOfflineDataPair(input.csvPath, input.metaPath);
    csvSchemaValid = !["missing_required_fields", "unsupported_schema", "blocked"].includes(String(intake.contractVerdict));
    metaValid = hasMeta && !intake.blockingReasons.includes("meta_json_required") && intake.meta?.sourceType === "user_offline";
    noSensitiveFields = !intake.blockingReasons.includes("metadata_contains_forbidden_sensitive_key");
    blockingReasons.push(...intake.blockingReasons);
    warnings.push(...intake.warnings);
    if (hasCsv && intake.meta?.timeframe) {
      const imported = importOfflineMarketData(readFileSync(input.csvPath, "utf8"), {
        filename: input.csvPath,
        symbol: intake.meta.symbol,
        timeframe: intake.meta.timeframe,
        sourceLabel: intake.meta.sourceLabel
      });
      const integrity = auditTimeSeriesIntegrity(imported.rows, intake.meta.timeframe);
      const readiness = scoreRealDataReadiness({ intake, integrity });
      timeIntegrityPass = integrity.verdict === "pass";
      dataQualityPass = intake.dataQualityVerdict === "pass" || intake.dataQualityVerdict === "warning";
      readinessScore = readiness.totalScore;
      readyForSingleRun = intake.readyForTrial && readiness.verdict !== "not_ready";
      warnings.push(...integrity.verdict === "warning" ? ["time_integrity_warning"] : []);
      if (integrity.verdict === "reject") blockingReasons.push("time_integrity_reject");
    }
  } else {
    if (!hasCsv) blockingReasons.push("csv_missing");
    if (!hasMeta) blockingReasons.push("meta_missing");
  }
  const catalog = buildUserOfflineDataCatalog(input.userOfflineDir ?? "data/user_offline");
  const catalogReady = catalog.readyCount > 0;
  const localBuildRecorded = input.localBuildRecord ? summarizeLocalBuildVerification(input.localBuildRecord).finalVerdict !== "unverified" : false;
  if (!localBuildRecorded) warnings.push("local_build_not_recorded");
  const safetyAuditPass = input.safetyAuditPass ?? false;
  const researchAuditPass = input.researchAuditPass ?? false;
  if (!safetyAuditPass) warnings.push("safety_audit_not_recorded_pass");
  if (!researchAuditPass) warnings.push("research_audit_not_recorded_pass");
  return {
    hasCsv,
    hasMeta,
    csvSchemaValid,
    metaValid,
    noSensitiveFields,
    timeIntegrityPass,
    dataQualityPass,
    readinessScore,
    catalogReady,
    localBuildRecorded,
    safetyAuditPass,
    researchAuditPass,
    readyForSingleRun,
    readyForBatchRun: catalogReady,
    blockingReasons: [...new Set(blockingReasons)],
    warnings: [...new Set(warnings)]
  };
}

export function summarizeActivationChecklist(checklist: RealDataActivationChecklist): string {
  return `single=${checklist.readyForSingleRun}; batch=${checklist.readyForBatchRun}; score=${checklist.readinessScore}`;
}

export function assertReadyForSingleStrategyLab(checklist: RealDataActivationChecklist): void {
  if (!checklist.readyForSingleRun) throw new Error(`single_strategy_lab_not_ready:${checklist.blockingReasons.join(",") || "readiness_failed"}`);
}

export function assertReadyForBatchStrategyLab(checklist: RealDataActivationChecklist): void {
  if (!checklist.readyForBatchRun) throw new Error("batch_strategy_lab_not_ready:no_ready_user_offline_dataset");
}
