import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

test("package.json exposes build readiness scripts", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { scripts: Record<string, string> };
  for (const script of ["dev", "build", "start", "test", "typecheck", "lint", "audit:safety", "audit:research"]) {
    assert.equal(typeof pkg.scripts[script], "string", `${script} script missing`);
    assert.ok(pkg.scripts[script]!.length > 0);
  }
  assert.equal(pkg.scripts.typecheck, "tsc --noEmit");
});

test("all primary App Router pages exist for local build readiness", () => {
  const routes = [
    "page.tsx",
    "data/page.tsx",
    "strategy/page.tsx",
    "backtest/page.tsx",
    "hedge/page.tsx",
    "scan/page.tsx",
    "permutation/page.tsx",
    "replay/page.tsx",
    "risk/page.tsx",
    "safety/page.tsx",
    "live-plan/page.tsx",
    "research/page.tsx",
    "tca/page.tsx",
    "promotion/page.tsx",
    "regime/page.tsx",
    "datasets/page.tsx",
    "artifacts/page.tsx",
    "runs/page.tsx",
    "exports/page.tsx",
    "local-validation/page.tsx",
    "strategy-lab-runbook/page.tsx",
    "data-prep/page.tsx",
    "kline-analysis/page.tsx",
    "public-data/page.tsx",
    "user-offline/page.tsx",
    "user-offline-catalog/page.tsx",
    "batch-trials/page.tsx",
    "stability/page.tsx",
    "portfolio-dossier/page.tsx",
    "features/page.tsx",
    "signals/page.tsx",
    "execution-sim/page.tsx",
    "decay/page.tsx",
    "failure-memory/page.tsx",
    "research-notes/page.tsx",
    "human-review/page.tsx",
    "portfolio-lab/page.tsx",
    "risk-budget/page.tsx",
    "real-trials/page.tsx"
  ];
  for (const route of routes) {
    assert.equal(existsSync(join(root, "src/app", route)), true, `${route} missing`);
  }
});

test("frontend build readiness doc exists without false success claims", () => {
  const docPath = join(root, "docs/frontend_build_readiness.md");
  assert.equal(existsSync(docPath), true);
  const doc = readFileSync(docPath, "utf8");
  for (const command of ["node -v", "npm -v", "npm install", "npm run typecheck", "npm run build", "npm run dev"]) {
    assert.match(doc, new RegExp(command.replaceAll(" ", "\\s+")));
  }
  assert.doesNotMatch(doc.toLowerCase(), /build has succeeded|next dev started|dev server started/);
});
