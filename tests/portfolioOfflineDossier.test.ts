import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { auditCrossDatasetStability } from "../src/lib/crossDatasetStability.ts";
import { auditCrossRegimePerformance } from "../src/lib/crossRegimeAudit.ts";
import { auditMultiTimeframeConsistency } from "../src/lib/multiTimeframeConsistency.ts";
import { createPortfolioOfflineDossier, exportPortfolioOfflineDossier, generatePortfolioOfflineDossierMarkdown } from "../src/lib/portfolioOfflineDossier.ts";
import { calculateStrategyRobustnessScore } from "../src/lib/strategyRobustnessScore.ts";
import { validateSafetyBoundary } from "../src/lib/safety.ts";

function dossier() {
  const safety = validateSafetyBoundary();
  const crossDataset = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [
    { datasetId: "a", symbol: "BTCUSDT", timeframe: "5m", netReturnAfterCost: 0.03, maxDrawdown: 0.05, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" },
    { datasetId: "b", symbol: "ETHUSDT", timeframe: "15m", netReturnAfterCost: 0.025, maxDrawdown: 0.06, tcaFragility: "robust", rebateDependencyScore: 0.1, verdict: "pass" }
  ] });
  const crossRegime = auditCrossRegimePerformance({ strategyName: "s", performances: [
    { regime: "trend_up", tradeCount: 30, netReturnAfterCost: 0.03, maxDrawdown: 0.05, winRate: 0.55, expectancy: 0.01, tcaVerdict: "pass" },
    { regime: "range", tradeCount: 20, netReturnAfterCost: 0.02, maxDrawdown: 0.04, winRate: 0.52, expectancy: 0.003, tcaVerdict: "pass" },
    { regime: "trend_down", tradeCount: 20, netReturnAfterCost: 0.01, maxDrawdown: 0.04, winRate: 0.5, expectancy: 0.002, tcaVerdict: "pass" }
  ] });
  const multiTimeframe = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "BTCUSDT", results: [
    { timeframe: "5m", netReturnAfterCost: 0.02, maxDrawdown: 0.05, tradeCount: 30, verdict: "pass" },
    { timeframe: "15m", netReturnAfterCost: 0.015, maxDrawdown: 0.04, tradeCount: 20, verdict: "pass" }
  ] });
  const robustness = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 2, syntheticOnly: false, crossDataset, crossRegime, multiTimeframe, reproducible: true, safety });
  return createPortfolioOfflineDossier({
    strategyName: "s",
    strategyVersionId: "v",
    datasetCount: 2,
    symbols: ["BTCUSDT", "ETHUSDT"],
    timeframes: ["5m", "15m"],
    crossDatasetStability: crossDataset,
    crossRegimePerformance: crossRegime,
    multiTimeframeConsistency: multiTimeframe,
    portfolioRiskSummary: "pass",
    tcaSummary: "pass",
    rebateDependencySummary: "low",
    promotionSummary: "research only",
    robustnessScore: robustness,
    safetyStatus: safety,
    featureStoreCoverageSummary: "coverage pass",
    signalRegistrySummary: "signals pending",
    executionQualitySummary: "simulation pass",
    strategyDecaySummary: "no decay",
    backtestPaperComparatorSummary: "paper pending",
    failureMemorySummary: "no critical failures",
    researchAgentNotesSummary: "notes clean",
    humanReviewSummary: "review pending",
    strategyPortfolioSummary: "diversified",
    riskBudgetSummary: "budget pass",
    modelGovernanceSummary: "research governance only"
  });
}

test("portfolio offline dossier renders all major sections", () => {
  const markdown = generatePortfolioOfflineDossierMarkdown(dossier());
  for (const section of ["Executive Summary", "Safety Boundary", "Dataset Coverage", "Cross Dataset Stability", "Cross Regime Performance", "Multi Timeframe Consistency", "Feature Store Coverage", "Signal Registry Summary", "Execution Quality Simulation", "Failure Memory", "Human Review", "Risk Budget", "Model Governance Summary", "Required Next Actions"]) {
    assert.match(markdown, new RegExp(section));
  }
});

test("portfolio offline dossier avoids prohibited recommendation terms", () => {
  const markdown = generatePortfolioOfflineDossierMarkdown(dossier());
  assert.doesNotMatch(markdown, /\b(BUY|SELL|GO LIVE|AUTO TRADE|GUARANTEED PROFIT)\b/);
});

test("portfolio offline dossier exports markdown and json", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-portfolio-dossier-"));
  const exported = exportPortfolioOfflineDossier({ dossier: dossier(), outputDir: dir });
  assert.equal(existsSync(exported.markdownPath), true);
  assert.equal(existsSync(exported.jsonPath), true);
  assert.match(readFileSync(exported.markdownPath, "utf8"), /No Live Execution/);
});

test("portfolio offline dossier marks missing data as needs more data", () => {
  const safety = validateSafetyBoundary();
  const crossDataset = auditCrossDatasetStability({ strategyName: "s", strategyVersionId: "v", performances: [] });
  const crossRegime = auditCrossRegimePerformance({ strategyName: "s", performances: [] });
  const multiTimeframe = auditMultiTimeframeConsistency({ strategyName: "s", symbol: "x", results: [] });
  const robustness = calculateStrategyRobustnessScore({ realOfflineDatasetCount: 0, syntheticOnly: false, crossDataset, crossRegime, multiTimeframe, reproducible: false, safety });
  const report = createPortfolioOfflineDossier({
    strategyName: "s",
    strategyVersionId: "v",
    datasetCount: 0,
    symbols: [],
    timeframes: [],
    crossDatasetStability: crossDataset,
    crossRegimePerformance: crossRegime,
    multiTimeframeConsistency: multiTimeframe,
    portfolioRiskSummary: "pending",
    tcaSummary: "pending",
    rebateDependencySummary: "pending",
    promotionSummary: "pending",
    robustnessScore: robustness,
    safetyStatus: safety
  });
  assert.equal(report.finalInstitutionalVerdict, "NEEDS_MORE_DATA");
});
