import type { UserOfflineIntakeReport } from "./userOfflineDataIntake.ts";
import type { TimeSeriesIntegrityReport } from "./timeSeriesIntegrity.ts";

export interface RealDataReadinessScore {
  schemaScore: number;
  provenanceScore: number;
  rowCountScore: number;
  integrityScore: number;
  qualityScore: number;
  metaScore: number;
  totalScore: number;
  verdict: "not_ready" | "limited_trial" | "ready_for_trial";
  blockingReasons: string[];
  warnings: string[];
}

export function scoreRealDataReadiness(input: {
  intake: UserOfflineIntakeReport;
  integrity?: TimeSeriesIntegrityReport | undefined;
}): RealDataReadinessScore {
  const { intake, integrity } = input;
  const blockingReasons = [...intake.blockingReasons];
  const warnings = [...intake.warnings];
  if (!intake.metaExists) blockingReasons.push("meta_json_required");
  if (!intake.csvExists) blockingReasons.push("csv_required");
  if (intake.blockingReasons.includes("metadata_contains_forbidden_sensitive_key")) blockingReasons.push("sensitive_metadata_blocked");

  const schemaScore = intake.contractVerdict === "missing_required_fields" || intake.contractVerdict === "not_checked" ? 0 : 20;
  const provenanceScore = intake.meta?.sourceLabel && intake.meta.sourceType === "user_offline" ? 20 : 0;
  const requiredRows = intake.meta?.timeframe === "1m" ? 10_000 : intake.meta?.timeframe === "5m" ? 5_000 : intake.meta?.timeframe === "15m" ? 3_000 : 2_000;
  const rowCountScore = intake.rowCount >= requiredRows ? 20 : intake.rowCount >= Math.max(300, Math.floor(requiredRows * 0.2)) ? 10 : 0;
  if (rowCountScore < 20 && intake.rowCount > 0) warnings.push("limited_history_row_count");
  const integrityScore = !integrity ? 10 : integrity.verdict === "pass" ? 20 : integrity.verdict === "warning" ? 10 : 0;
  if (integrity?.verdict === "reject") blockingReasons.push("time_series_integrity_reject");
  const qualityScore = intake.dataQualityVerdict === "pass" ? 20 : intake.dataQualityVerdict === "warning" ? 10 : 0;
  const metaScore = intake.metaExists && intake.meta?.symbol && intake.meta?.timeframe ? 20 : 0;
  const totalScore = Math.min(100, schemaScore + provenanceScore + rowCountScore + integrityScore + qualityScore);
  const uniqueBlockingReasons = [...new Set(blockingReasons)];
  const uniqueWarnings = [...new Set(warnings)];
  const verdict =
    uniqueBlockingReasons.length > 0 || metaScore === 0
      ? "not_ready"
      : totalScore < 60
        ? "not_ready"
        : totalScore <= 80
          ? "limited_trial"
          : "ready_for_trial";
  return {
    schemaScore,
    provenanceScore,
    rowCountScore,
    integrityScore,
    qualityScore,
    metaScore,
    totalScore,
    verdict,
    blockingReasons: uniqueBlockingReasons,
    warnings: uniqueWarnings
  };
}
