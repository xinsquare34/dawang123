import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("package scripts encode test, typecheck, build, and research audit entry points", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
  assert.equal(pkg.scripts.test, "node --test tests/*.test.ts");
  assert.equal(pkg.scripts.typecheck, "tsc --noEmit");
  assert.equal(pkg.scripts.build, "next build");
  assert.equal(pkg.scripts["audit:safety"], "node scripts/audit-safety.mjs");
  assert.equal(pkg.scripts["audit:research"], "node scripts/audit-research.mjs");
});

test("lint script is explicit placeholder and does not add unreviewed dependencies", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string>; devDependencies?: Record<string, string> };
  assert.equal(pkg.scripts.lint, "node scripts/lint-future.mjs");
  assert.equal(Boolean(pkg.devDependencies?.eslint), false);
});
