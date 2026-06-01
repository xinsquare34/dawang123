export type FailureCategory =
  | "data_missing"
  | "meta_missing"
  | "schema_invalid"
  | "provenance_invalid"
  | "insufficient_rows"
  | "timestamp_integrity_failed"
  | "data_quality_failed"
  | "backtest_no_trades"
  | "tca_failed"
  | "rebate_dependency"
  | "promotion_cap_blocked"
  | "artifact_missing"
  | "safety_blocked"
  | "unknown";

export interface TrialFailureReport {
  category: FailureCategory;
  severity: "warning" | "error" | "blocked";
  blocking: boolean;
  message: string;
  suggestedFix: string;
  nextRequiredAction: string;
}

function report(category: FailureCategory, severity: TrialFailureReport["severity"], message: string, suggestedFix: string): TrialFailureReport {
  return {
    category,
    severity,
    blocking: severity === "blocked" || severity === "error",
    message,
    suggestedFix,
    nextRequiredAction: suggestedFix
  };
}

export function classifyTrialFailure(input: { errorText?: string; blockingReasons?: string[]; warnings?: string[] }): TrialFailureReport {
  const text = `${input.errorText ?? ""} ${(input.blockingReasons ?? []).join(" ")} ${(input.warnings ?? []).join(" ")}`.toLowerCase();
  if (text.includes("csv_required") || text.includes("input_csv_missing") || text.includes("data_missing")) return report("data_missing", "blocked", "CSV file is missing.", "Place the user offline CSV in data/user_offline.");
  if (text.includes("meta_json_required") || text.includes("metadata_missing")) return report("meta_missing", "blocked", "Metadata file is missing.", "Create the paired .meta.json provenance file.");
  if (text.includes("missing_required_fields") || text.includes("schema")) return report("schema_invalid", "blocked", "CSV schema is invalid.", "Normalize required OHLCV fields before trial.");
  if (text.includes("source_label_required") || text.includes("source_type_must_be_user_offline") || text.includes("provenance")) return report("provenance_invalid", "error", "Dataset provenance is invalid or incomplete.", "Fix sourceLabel, exchangeLabel, symbol, timeframe, and sourceType.");
  if (text.includes("insufficient_history") || text.includes("sample_too_small")) return report("insufficient_rows", "warning", "Dataset history is too short for full validation.", "Add more offline history or accept limited-trial promotion cap.");
  if (text.includes("time_series_integrity_reject") || text.includes("outoforder")) return report("timestamp_integrity_failed", "blocked", "Timestamp integrity failed.", "Fix ordering, duplicates, and gap issues before trial.");
  if (text.includes("data_quality") || text.includes("quality=reject")) return report("data_quality_failed", "error", "Data quality failed.", "Correct abnormal OHLCV rows and rerun data quality checks.");
  if (text.includes("tradecount=0") || text.includes("no_trades")) return report("backtest_no_trades", "warning", "Backtest produced no simulated trades.", "Review strategy parameters and dataset regime coverage.");
  if (text.includes("tca") && text.includes("reject")) return report("tca_failed", "error", "Transaction cost analysis rejected the result.", "Review fee, spread, slippage, and cost stress assumptions.");
  if (text.includes("rebate_dependency")) return report("rebate_dependency", "blocked", "Result depends too heavily on rebates.", "Reject or redesign the strategy with rebate-independent edge.");
  if (text.includes("promotion") || text.includes("cap")) return report("promotion_cap_blocked", "warning", "Promotion gate capped the research level.", "Review missing OOS, cost stress, artifacts, or provenance.");
  if (text.includes("artifact")) return report("artifact_missing", "error", "Required artifact is missing.", "Regenerate dossier and artifact manifest.");
  if (text.includes("safety")) return report("safety_blocked", "blocked", "Safety boundary blocked the run.", "Resolve safety boundary violations before continuing.");
  return report("unknown", "warning", "Failure category is unknown.", "Preserve the full error text for manual audit.");
}
