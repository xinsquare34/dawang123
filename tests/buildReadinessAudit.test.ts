import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runBuildReadinessAudit } from "../src/lib/buildReadinessAudit.ts";

test("build readiness audit passes current static project structure", () => {
  const report = runBuildReadinessAudit();
  assert.equal(report.packageJsonExists, true);
  assert.equal(report.tsconfigExists, true);
  assert.equal(report.missingScripts.length, 0);
  assert.equal(report.missingRoutes.length, 0);
  assert.equal(report.componentImportsKnown, true);
  assert.equal(report.docsExist, true);
  assert.equal(report.readinessVerdict, "pass");
});

test("build readiness audit reports missing scripts", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-build-audit-"));
  mkdirSync(join(root, "src/app"), { recursive: true });
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { dev: "next dev" } }));
  writeFileSync(join(root, "tsconfig.json"), "{}");
  writeFileSync(join(root, "docs/frontend_build_readiness.md"), "docs");
  writeFileSync(join(root, "docs/local_environment_verification.md"), "docs");
  const report = runBuildReadinessAudit(root);
  assert.ok(report.missingScripts.includes("build"));
  assert.equal(report.readinessVerdict, "fail");
});

test("build readiness audit reports missing local validation route", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-build-routes-"));
  mkdirSync(join(root, "src/app/data"), { recursive: true });
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { dev: "x", build: "x", start: "x", test: "x", typecheck: "x", "audit:safety": "x", "audit:research": "x" } }));
  writeFileSync(join(root, "tsconfig.json"), "{}");
  writeFileSync(join(root, "src/app/page.tsx"), "export default function Page(){return null}");
  writeFileSync(join(root, "src/app/data/page.tsx"), "export default function Page(){return null}");
  writeFileSync(join(root, "docs/frontend_build_readiness.md"), "docs");
  writeFileSync(join(root, "docs/local_environment_verification.md"), "docs");
  const report = runBuildReadinessAudit(root);
  assert.ok(report.missingRoutes.includes("/local-validation"));
});

test("build readiness audit detects unknown relative imports", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-build-imports-"));
  mkdirSync(join(root, "src/app"), { recursive: true });
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { dev: "x", build: "x", start: "x", test: "x", typecheck: "x", "audit:safety": "x", "audit:research": "x" } }));
  writeFileSync(join(root, "tsconfig.json"), "{}");
  writeFileSync(join(root, "docs/frontend_build_readiness.md"), "docs");
  writeFileSync(join(root, "docs/local_environment_verification.md"), "docs");
  writeFileSync(join(root, "src/app/page.tsx"), "import { Missing } from './missing'; export default function Page(){return Missing}");
  const report = runBuildReadinessAudit(root);
  assert.equal(report.componentImportsKnown, false);
});
