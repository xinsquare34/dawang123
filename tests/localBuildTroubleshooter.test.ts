import test from "node:test";
import assert from "node:assert/strict";
import { classifyBuildError, buildTroubleshootingChecklist, formatBuildTriageReport } from "../src/lib/localBuildTroubleshooter.ts";

test("build troubleshooter classifies missing npm", () => {
  const item = classifyBuildError("zsh:1: command not found: npm");
  assert.equal(item.category, "npm_missing");
  assert.ok(item.requiredUserOutput.includes("npm -v"));
});

test("build troubleshooter classifies typecheck failures", () => {
  const item = classifyBuildError("TypeScript type error in src/app/page.tsx");
  assert.equal(item.category, "typecheck_failure");
});

test("build troubleshooter checklist includes safe cases", () => {
  const checklist = buildTroubleshootingChecklist();
  assert.ok(checklist.length >= 6);
  assert.ok(checklist.every((item) => item.forbiddenActions.length > 0));
});

test("build triage report avoids unsafe automatic repair claims", () => {
  const report = formatBuildTriageReport(classifyBuildError("module not found"));
  assert.match(report, /Safe Next Actions/);
  assert.match(report, /Forbidden Actions/);
});
