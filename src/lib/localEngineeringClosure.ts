import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { spawnSync } from "node:child_process";

export interface LocalEngineeringClosureReport {
  generatedAt: string;
  nodeAvailable: boolean;
  nodeVersion: string | null;
  npmAvailable: boolean;
  npmVersion: string | null;
  packageJsonExists: boolean;
  packageLockExists: boolean;
  nodeModulesExists: boolean;
  scripts: {
    dev: boolean;
    build: boolean;
    typecheck: boolean;
    test: boolean;
    auditSafety: boolean;
    auditResearch: boolean;
  };
  nextBuildArtifactExists: boolean;
  commandResults: {
    npmInstall: "pass" | "fail" | "not_recorded";
    typecheck: "pass" | "fail" | "not_recorded";
    build: "pass" | "fail" | "not_recorded";
    dev: "pass" | "fail" | "not_recorded";
  };
  frontendBuildVerified: boolean;
  frontendDevVerified: boolean;
  verdict: "verified" | "partial" | "blocked";
  warnings: string[];
  blockingReasons: string[];
  noLiveExecution: true;
}

interface LocalEngineeringCommandResults {
  npmInstall?: "pass" | "fail";
  typecheck?: "pass" | "fail";
  build?: "pass" | "fail";
  dev?: "pass" | "fail";
}

function commandVersion(command: string, args: string[]): string | null {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status !== 0) return null;
  return result.stdout.trim() || null;
}

export function buildLocalEngineeringClosureReport(root = "."): LocalEngineeringClosureReport {
  const packageJsonPath = `${root}/package.json`;
  const packageJsonExists = existsSync(packageJsonPath);
  const packageJson = packageJsonExists ? JSON.parse(readFileSync(packageJsonPath, "utf8")) as { scripts?: Record<string, string> } : { scripts: {} };
  const scripts = packageJson.scripts ?? {};
  const nodeVersion = commandVersion("node", ["-v"]);
  const npmVersion = commandVersion("npm", ["-v"]);
  const reportScripts = {
    dev: Boolean(scripts.dev),
    build: Boolean(scripts.build),
    typecheck: Boolean(scripts.typecheck),
    test: Boolean(scripts.test),
    auditSafety: Boolean(scripts["audit:safety"]),
    auditResearch: Boolean(scripts["audit:research"])
  };
  const packageLockExists = existsSync(`${root}/package-lock.json`);
  const nodeModulesExists = existsSync(`${root}/node_modules`);
  const nextBuildArtifactExists = existsSync(`${root}/.next/BUILD_ID`) || existsSync(`${root}/.next/build-manifest.json`);
  const commandResultsPath = `${root}/k线数据分析/indexes/local_engineering_command_results.json`;
  const commandResultsRaw = existsSync(commandResultsPath)
    ? JSON.parse(readFileSync(commandResultsPath, "utf8")) as LocalEngineeringCommandResults
    : {};
  const commandResults: LocalEngineeringClosureReport["commandResults"] = {
    npmInstall: commandResultsRaw.npmInstall ?? "not_recorded",
    typecheck: commandResultsRaw.typecheck ?? "not_recorded",
    build: commandResultsRaw.build ?? "not_recorded",
    dev: commandResultsRaw.dev ?? "not_recorded"
  };
  const blockingReasons = [
    ...(nodeVersion ? [] : ["node_missing"]),
    ...(npmVersion ? [] : ["npm_missing"]),
    ...(packageJsonExists ? [] : ["package_json_missing"]),
    ...(reportScripts.build ? [] : ["npm_build_script_missing"]),
    ...(reportScripts.typecheck ? [] : ["npm_typecheck_script_missing"]),
    ...(reportScripts.dev ? [] : ["npm_dev_script_missing"])
  ];
  const warnings = [
    ...(packageLockExists ? [] : ["package_lock_missing_until_npm_install"]),
    ...(nodeModulesExists ? [] : ["node_modules_missing_until_npm_install"]),
    ...(nextBuildArtifactExists ? [] : ["next_build_artifact_missing_until_npm_run_build"]),
    ...(commandResults.npmInstall === "pass" ? [] : [`npm_install_${commandResults.npmInstall}`]),
    ...(commandResults.typecheck === "pass" ? [] : [`typecheck_${commandResults.typecheck}`]),
    ...(commandResults.build === "pass" ? [] : [`build_${commandResults.build}`]),
    ...(commandResults.dev === "pass" ? [] : [`dev_${commandResults.dev}`])
  ];
  const frontendBuildVerified = blockingReasons.length === 0 && packageLockExists && nodeModulesExists && nextBuildArtifactExists && commandResults.typecheck === "pass" && commandResults.build === "pass";
  return {
    generatedAt: new Date().toISOString(),
    nodeAvailable: Boolean(nodeVersion),
    nodeVersion,
    npmAvailable: Boolean(npmVersion),
    npmVersion,
    packageJsonExists,
    packageLockExists,
    nodeModulesExists,
    scripts: reportScripts,
    nextBuildArtifactExists,
    commandResults,
    frontendBuildVerified,
    frontendDevVerified: commandResults.dev === "pass",
    verdict: blockingReasons.length > 0 ? "blocked" : frontendBuildVerified && commandResults.dev === "pass" ? "verified" : "partial",
    warnings,
    blockingReasons,
    noLiveExecution: true
  };
}

export function writeLocalEngineeringClosureReport(report: LocalEngineeringClosureReport, outputPath = "k线数据分析/indexes/local_engineering_closure.json"): LocalEngineeringClosureReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
