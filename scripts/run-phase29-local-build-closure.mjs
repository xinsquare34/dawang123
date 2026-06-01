#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { buildPhase29LocalBuildClosureReport, writePhase29LocalBuildClosureArtifacts } from "../src/lib/phase29LocalBuildClosure.ts";

function tryCommand(command, args = []) {
  try {
    return execFileSync(command, args, { encoding: "utf8" }).trim() || null;
  } catch {
    return null;
  }
}

const nodePath = tryCommand("command", ["-v", "node"]) ?? process.execPath;
const nodeVersion = tryCommand("node", ["-v"]) ?? process.version;
const npmPath = tryCommand("command", ["-v", "npm"]);
const report = writePhase29LocalBuildClosureArtifacts(buildPhase29LocalBuildClosureReport({ nodePath, nodeVersion, npmPath, useObservedClosure: true }));

console.log(JSON.stringify({
  phase: report.phase,
  verdict: report.verdict,
  npmAvailable: report.npmAvailable,
  frontendVerified: report.frontendVerified,
  uiReadiness: report.uiReadiness,
  blockingReasons: report.blockingReasons,
  reportPath: "k线数据分析/indexes/phase29_local_build_closure.json",
  dossierPath: "k线数据分析/dossiers/phase29_local_build_closure.md",
  noLiveExecution: report.noLiveExecution
}, null, 2));
