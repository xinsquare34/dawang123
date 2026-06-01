import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase29LocalBuildClosureReport, generatePhase29LocalBuildClosureDossier, writePhase29LocalBuildClosureArtifacts } from "../src/lib/phase29LocalBuildClosure.ts";

test("phase29 reports incomplete UI readiness when npm is missing", () => {
  const report = buildPhase29LocalBuildClosureReport({ nodePath: "/node", nodeVersion: "v1.0.0", npmPath: null });
  assert.equal(report.npmAvailable, false);
  assert.equal(report.uiReadiness, "incomplete");
  assert.equal(report.frontendVerified, false);
});

test("phase29 never claims frontend verified without real build/dev", () => {
  const report = buildPhase29LocalBuildClosureReport({ nodePath: "/node", nodeVersion: "v1.0.0", npmPath: "/npm" });
  assert.equal(report.frontendVerified, false);
  assert.equal(report.verdict, "partial");
});

test("phase29 dossier contains no live notice", () => {
  const report = buildPhase29LocalBuildClosureReport({ nodePath: "/node", nodeVersion: "v1.0.0", npmPath: null });
  assert.ok(generatePhase29LocalBuildClosureDossier(report).includes("No Live Execution"));
});

test("phase29 writer saves artifacts", () => {
  const report = writePhase29LocalBuildClosureArtifacts(buildPhase29LocalBuildClosureReport({ nodePath: "/node", nodeVersion: "v1.0.0", npmPath: null }));
  assert.equal(report.noLiveExecution, true);
});
