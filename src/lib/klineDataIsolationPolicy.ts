import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export type KlineFileLocationClassification =
  | "inside_kline_workspace"
  | "allowed_small_pointer"
  | "allowed_small_fixture"
  | "outside_workspace_warning"
  | "outside_workspace_blocked";

export interface KlineIsolationFinding {
  path: string;
  sizeBytes: number;
  classification: KlineFileLocationClassification;
  reason: string;
}

export interface KlineIsolationReport {
  workspaceRoot: string;
  findings: KlineIsolationFinding[];
  warnings: string[];
  blockingReasons: string[];
  verdict: "pass" | "warning" | "blocked";
}

function collectFiles(root: string): string[] {
  if (!existsSync(root)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(root)) {
    if (entry === "node_modules" || entry === ".next" || entry === ".git") continue;
    const path = join(root, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) output.push(...collectFiles(path));
    else output.push(path);
  }
  return output;
}

export function classifyKlineFileLocation(input: {
  projectRoot?: string;
  filePath: string;
  sizeBytes: number;
  warningThresholdBytes?: number;
}): KlineFileLocationClassification {
  const projectRoot = input.projectRoot ?? ".";
  const workspaceRoot = resolve(getKlineWorkspacePaths(projectRoot).rootDir);
  const resolved = resolve(input.filePath);
  if (resolved.startsWith(workspaceRoot)) return "inside_kline_workspace";
  if (resolved.includes(`${projectRoot}/data/user_offline`) && input.sizeBytes <= 128 * 1024) return "allowed_small_pointer";
  if (input.sizeBytes > (input.warningThresholdBytes ?? 10 * 1024 * 1024)) return "outside_workspace_blocked";
  return "allowed_small_fixture";
}

export function scanLargeKlineFilesOutsideWorkspace(projectRoot = ".", thresholdBytes = 10 * 1024 * 1024): KlineIsolationFinding[] {
  return collectFiles(projectRoot)
    .filter((path) => /\.(csv|zip|parquet)$/i.test(path))
    .map((path) => {
      const sizeBytes = statSync(path).size;
      const classification = classifyKlineFileLocation({ projectRoot, filePath: path, sizeBytes, warningThresholdBytes: thresholdBytes });
      return {
        path: relative(projectRoot, path),
        sizeBytes,
        classification,
        reason: classification === "inside_kline_workspace" ? "stored in isolated kline workspace" : "kline-like file outside isolated workspace"
      };
    })
    .filter((finding) => finding.classification !== "inside_kline_workspace" && finding.classification !== "allowed_small_pointer" && finding.classification !== "allowed_small_fixture");
}

export function buildKlineIsolationReport(projectRoot = ".", thresholdBytes = 10 * 1024 * 1024): KlineIsolationReport {
  const workspaceRoot = getKlineWorkspacePaths(projectRoot).rootDir;
  const findings = scanLargeKlineFilesOutsideWorkspace(projectRoot, thresholdBytes);
  const blockingReasons = findings.filter((finding) => finding.classification === "outside_workspace_blocked").map((finding) => `large_kline_file_outside_workspace:${finding.path}`);
  const warnings = findings.filter((finding) => finding.classification === "outside_workspace_warning").map((finding) => `kline_file_outside_workspace:${finding.path}`);
  return {
    workspaceRoot,
    findings,
    warnings,
    blockingReasons,
    verdict: blockingReasons.length > 0 ? "blocked" : warnings.length > 0 ? "warning" : "pass"
  };
}

export function assertKlineFilesInsideWorkspace(projectRoot = ".", thresholdBytes = 10 * 1024 * 1024): void {
  const report = buildKlineIsolationReport(projectRoot, thresholdBytes);
  if (report.verdict === "blocked") throw new Error(report.blockingReasons.join("; "));
}
