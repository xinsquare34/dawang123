import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { createDefaultDualAccountConfig } from "../src/lib/dualAccountModel.ts";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { computeHedgeCycleMetrics } from "../src/lib/hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency } from "../src/lib/dualAccountRebateAudit.ts";
import { evaluateHedgeCycleExposure } from "../src/lib/hedgeExposureRisk.ts";
import { runDualLegExecutionSimulations } from "../src/lib/dualLegExecutionSimulator.ts";
import { evaluateDualAccountPromotionGate } from "../src/lib/dualAccountPromotionGate.ts";
import { generateDualAccountHedgeDossierJson, generateDualAccountHedgeDossierMarkdown, saveDualAccountHedgeDossier, validateDualAccountHedgeDossier } from "../src/lib/dualAccountHedgeDossier.ts";

function input() {
  const cycle = createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } });
  return { generatedAt: "now", dualAccountConfig: createDefaultDualAccountConfig(), dataCoverageSummary: "test coverage", hedgeCycles: [cycle], hedgeCycleMetrics: computeHedgeCycleMetrics([cycle]), rebateAudit: auditDualAccountRebateDependency([cycle]), exposureRisk: evaluateHedgeCycleExposure(cycle), executionSimulations: runDualLegExecutionSimulations(cycle), paperReplay: null, hedgeCandidates: [], promotionDecision: evaluateDualAccountPromotionGate({ dualAccountAccountingPass: true, hedgeCyclePnlPass: true, hedgeRatioControlPass: true, netExposureControlPass: true, legMismatchSimulationPass: false, rebateDependencyPass: true, dualAccountPaperReplayPass: false, humanReviewPass: false }), staleLegacyMetrics: { generatedAt: "now", staleCount: 1, metrics: [], warnings: [] }, requiredNextActions: ["run more dual-account replay"] };
}

test("dual account dossier contains HedgeCycle primary section", () => {
  assert.ok(generateDualAccountHedgeDossierMarkdown(input()).includes("## HedgeCycle Primary Metrics"));
});

test("dual account dossier validation passes generated markdown", () => {
  assert.equal(validateDualAccountHedgeDossier(generateDualAccountHedgeDossierMarkdown(input())).verdict, "pass");
});

test("dual account dossier validation blocks forbidden recommendation terms", () => {
  assert.equal(validateDualAccountHedgeDossier(`${generateDualAccountHedgeDossierMarkdown(input())}\nBUY`).verdict, "blocked");
});

test("dual account dossier json marks single leg diagnostic only", () => {
  assert.equal(generateDualAccountHedgeDossierJson(input()).singleLegMetricsStatus, "diagnostic_only");
});

test("dual account dossier saves markdown and json", () => {
  const saved = saveDualAccountHedgeDossier(input(), mkdtempSync(`${tmpdir()}/dual-dossier-`));
  assert.equal(saved.validation.verdict, "pass");
});
