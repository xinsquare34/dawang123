import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export interface Phase29LocalBuildClosureReport {
  generatedAt: string;
  phase: "29";
  nodePath: string | null;
  nodeVersion: string;
  npmPath: string | null;
  npmAvailable: boolean;
  attemptedCommands: string[];
  skippedCommands: string[];
  frontendVerified: boolean;
  uiReadiness: "incomplete" | "verified";
  eslintStatus: "not_closed" | "not_required_for_current_build";
  verdict: "blocked" | "verified" | "partial";
  blockingReasons: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

export function buildPhase29LocalBuildClosureReport(input: { nodePath?: string | null; nodeVersion?: string; npmPath?: string | null; useObservedClosure?: boolean } = {}): Phase29LocalBuildClosureReport {
  const nodePath = Object.prototype.hasOwnProperty.call(input, "nodePath") ? input.nodePath ?? null : process.execPath;
  const npmPath = Object.prototype.hasOwnProperty.call(input, "npmPath") ? input.npmPath ?? null : existsSync("/usr/local/bin/npm") ? "/usr/local/bin/npm" : null;
  const npmAvailable = Boolean(npmPath);
  const engineeringClosurePath = "k线数据分析/indexes/local_engineering_closure.json";
  const shouldUseObservedClosure = input.useObservedClosure === true || !Object.prototype.hasOwnProperty.call(input, "npmPath");
  const engineeringClosure = shouldUseObservedClosure && existsSync(engineeringClosurePath)
    ? JSON.parse(readFileSync(engineeringClosurePath, "utf8")) as { verdict?: string; frontendBuildVerified?: boolean; frontendDevVerified?: boolean }
    : null;
  const frontendVerified = engineeringClosure?.verdict === "verified" && engineeringClosure.frontendBuildVerified === true && engineeringClosure.frontendDevVerified === true;
  return {
    generatedAt: new Date().toISOString(),
    phase: "29",
    nodePath,
    nodeVersion: input.nodeVersion ?? process.version,
    npmPath,
    npmAvailable,
    attemptedCommands: ["command -v node", "node -v", "command -v npm"],
    skippedCommands: npmAvailable ? [] : ["npm install", "npm run typecheck", "npm run build", "npm run dev"],
    frontendVerified,
    uiReadiness: frontendVerified ? "verified" : "incomplete",
    eslintStatus: frontendVerified ? "not_required_for_current_build" : "not_closed",
    verdict: frontendVerified ? "verified" : npmAvailable ? "partial" : "blocked",
    blockingReasons: frontendVerified ? [] : npmAvailable ? ["frontend_build_dev_not_run_in_phase29"] : ["npm_missing", "frontend_build_dev_unverified", "eslint_hardening_not_closed"],
    nextRequiredActions: [
      "install_node_lts_with_npm_or_restore_npm_on_path",
      "run_npm_install_typecheck_build_dev",
      "record_local_build_verification_after_real_success",
      "do_not_claim_frontend_verified_until_recorded"
    ],
    noLiveExecution: true
  };
}

export function generatePhase29LocalBuildClosureDossier(report: Phase29LocalBuildClosureReport): string {
  return `# Phase 29 Local Build / Typecheck / Frontend Closure

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 29 local engineering closure verdict: ${report.verdict}. Frontend verification is ${report.frontendVerified ? "complete for local research UI readiness" : "not complete"}.

## Environment
Node path: ${report.nodePath ?? "missing"}.
Node version: ${report.nodeVersion}.
npm path: ${report.npmPath ?? "missing"}.
npm available: ${String(report.npmAvailable)}.

## Commands
Attempted: ${report.attemptedCommands.join(", ")}.
Skipped: ${report.skippedCommands.join(", ")}.

## Verdict
${report.verdict}.
Blocking reasons: ${report.blockingReasons.join(", ")}.
UI readiness: ${report.uiReadiness}.
Frontend verified: ${String(report.frontendVerified)}.

## Required Next Actions
${report.blockingReasons.length === 0 ? "- keep rerunning typecheck/build before future frontend releases" : report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase29LocalBuildClosureArtifacts(report = buildPhase29LocalBuildClosureReport()): Phase29LocalBuildClosureReport {
  mkdirSync("k线数据分析/indexes", { recursive: true });
  mkdirSync("k线数据分析/dossiers", { recursive: true });
  writeFileSync("k线数据分析/indexes/phase29_local_build_closure.json", `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync("k线数据分析/dossiers/phase29_local_build_closure.md", generatePhase29LocalBuildClosureDossier(report));
  return report;
}
