import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { generateDualAccountPortfolioDossierMarkdown, saveDualAccountPortfolioDossier, validateDualAccountPortfolioDossier } from "../src/lib/dualAccountPortfolioDossier.ts";

const input = { batchReplay: { datasetCount: 4, executedCount: 4, aggregateHedgeCycleMetrics: { hedgeCycleCount: 10 }, aggregateExposureRisk: { exposureVerdict: "balanced" }, aggregateRebateAudit: { dependencyLevel: "low", verdict: "pass" } }, stability: { verdict: "pass", stabilityScore: 80 }, regime: { verdict: "pass", blockedRegimes: [] }, timeframe: { verdict: "pass", consistencyScore: 80 }, robustness: { verdict: "observe_only", totalScore: 70 }, eligibility: { eligibleForExpandedPaperReplay: false }, reranking: { verdict: "warning", candidateCount: 1 }, promotion: { verdict: "observe_only", decision: { maxAllowedStage: "observe_only" } } } as never;

test("dual account portfolio dossier contains HedgeCycle sections", () => {
  assert.ok(generateDualAccountPortfolioDossierMarkdown(input).includes("## HedgeCycle Stability"));
});

test("dual account portfolio dossier validates clean markdown", () => {
  assert.equal(validateDualAccountPortfolioDossier(generateDualAccountPortfolioDossierMarkdown(input)).verdict, "pass");
});

test("dual account portfolio dossier blocks prohibited terms", () => {
  assert.equal(validateDualAccountPortfolioDossier(`${generateDualAccountPortfolioDossierMarkdown(input)}\nBUY`).verdict, "blocked");
});

test("dual account portfolio dossier saves files", () => {
  const dir = mkdtempSync(join(tmpdir(), "portfolio-"));
  assert.equal(saveDualAccountPortfolioDossier(input, join(dir, "p.md"), join(dir, "p.json")).verdict, "pass");
});

test("dual account portfolio dossier states no live execution", () => {
  assert.ok(generateDualAccountPortfolioDossierMarkdown(input).includes("No Live Execution"));
});
