export interface FirstTrialCliArgs {
  csv: string;
  meta: string;
  strategy: string;
  out: string;
  costScenario: string;
}

function parseFlagMap(argv: string[]): Map<string, string> {
  const values = new Map<string, string>();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`missing value for --${key}`);
    values.set(key, value);
    index += 1;
  }
  return values;
}

export function parseFirstTrialCliArgs(argv: string[]): FirstTrialCliArgs {
  const values = parseFlagMap(argv);
  const csv = values.get("csv");
  const meta = values.get("meta");
  const strategy = values.get("strategy") ?? "trend_momentum_v1";
  const out = values.get("out") ?? "data/research/real_offline_trials";
  const costScenario = values.get("cost") ?? "normal_exchange_cost";
  if (!csv) throw new Error("missing required --csv");
  if (!meta) throw new Error("missing required --meta");
  return { csv, meta, strategy, out, costScenario };
}

export interface PrepareUserOfflineDataCliArgs {
  input: string;
  symbol?: string | undefined;
  timeframe?: string | undefined;
  exchange: string;
  out: string;
  dryRun: boolean;
  overwrite: boolean;
  previewRows: number;
  writeMeta: boolean;
  strict: boolean;
}

export function parsePrepareUserOfflineDataArgs(argv: string[]): PrepareUserOfflineDataCliArgs {
  const values = new Map<string, string | boolean>();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      values.set(key, true);
      continue;
    }
    values.set(key, next);
    index += 1;
  }
  const readString = (key: string): string | undefined => {
    const value = values.get(key);
    return typeof value === "string" ? value : undefined;
  };
  const readBoolean = (key: string, fallback: boolean): boolean => {
    const value = values.get(key);
    if (value === undefined) return fallback;
    if (value === true) return true;
    if (value === "true") return true;
    if (value === "false") return false;
    throw new Error(`invalid boolean for --${key}: ${value}`);
  };
  const readPositiveInteger = (key: string, fallback: number): number => {
    const value = readString(key);
    if (value === undefined) return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`invalid positive integer for --${key}: ${value}`);
    return parsed;
  };
  const input = values.get("input");
  if (typeof input !== "string" || input.length === 0) throw new Error("missing required --input");
  return {
    input,
    symbol: readString("symbol"),
    timeframe: readString("timeframe"),
    exchange: readString("exchange") ?? "user_provided_exchange_name",
    out: readString("out") ?? "data/user_offline",
    dryRun: readBoolean("dry-run", false),
    overwrite: readBoolean("overwrite", false),
    previewRows: readPositiveInteger("preview-rows", 5),
    writeMeta: readBoolean("write-meta", true),
    strict: readBoolean("strict", true)
  };
}

export interface RecordLocalBuildVerificationCliArgs {
  npmInstallStatus: "not_run" | "pass" | "fail";
  typecheckStatus: "not_run" | "pass" | "fail";
  buildStatus: "not_run" | "pass" | "fail";
  devServerStatus: "not_run" | "pass" | "fail";
  devServerUrl: string;
  userReportedError?: string | undefined;
  storagePath: string;
  nodeVersion: string;
  npmVersion: string;
}

function parseBuildStatus(raw: string | undefined, fallback: "not_run" | "pass" | "fail" = "not_run"): "not_run" | "pass" | "fail" {
  if (raw === undefined) return fallback;
  if (raw === "not_run" || raw === "pass" || raw === "fail") return raw;
  throw new Error(`invalid build verification status: ${raw}`);
}

export function parseRecordLocalBuildVerificationArgs(argv: string[]): RecordLocalBuildVerificationCliArgs {
  const values = parseFlagMap(argv);
  return {
    npmInstallStatus: parseBuildStatus(values.get("npmInstall")),
    typecheckStatus: parseBuildStatus(values.get("typecheck")),
    buildStatus: parseBuildStatus(values.get("build")),
    devServerStatus: parseBuildStatus(values.get("devServer")),
    devServerUrl: values.get("url") ?? "",
    userReportedError: values.get("error"),
    storagePath: values.get("out") ?? "data/research/local_build_verification.json",
    nodeVersion: values.get("nodeVersion") ?? "user_reported_or_unknown",
    npmVersion: values.get("npmVersion") ?? "user_reported_or_unknown"
  };
}
