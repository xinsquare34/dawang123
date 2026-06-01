import test from "node:test";
import assert from "node:assert/strict";
import { auditRebateDependency } from "../src/lib/feeRebateModel.ts";
import { mockBacktestReport, mockDataQuality, mockLiveReadiness, mockPermutationResult, mockScanResult } from "../src/lib/mockData.ts";
import { generateStrategyJudgmentReportMarkdown, type StrategyJudgmentReport } from "../src/lib/report.ts";

function baseReport(blocked = false): StrategyJudgmentReport {
  const safetyStatus = blocked
    ? {
        ...mockBacktestReport.safety,
        status: "SYSTEM BLOCKED" as const,
        blocked: true,
        message: "SAFETY BOUNDARY VIOLATION" as const,
        violations: ["canSubmitOrderNow expected false but received true"]
      }
    : mockBacktestReport.safety;
  const rebateAudit = auditRebateDependency({
    grossPnL: 10,
    withRebatePnL: 3,
    withoutRebatePnL: -1,
    feePaid: 8,
    rebateReceived: 5,
    effectiveFee: 3,
    slippageCost: 2,
    fundingCost: 0,
    netPnLAfterAllCosts: 3,
    tradeCount: 80,
    avgEdgePerTrade: 0.002,
    estimatedCostBuffer: 0.001
  });
  return {
    reportId: "report_test",
    generatedAt: new Date(0).toISOString(),
    strategyName: "trend_momentum",
    dataQuality: mockDataQuality,
    regimeSummary: "trend_up observed in synthetic sample",
    backtestSummary: mockBacktestReport,
    outOfSampleSummary: "not yet passed",
    costSummary: {
      grossPnL: mockBacktestReport.grossPnL,
      feePaid: mockBacktestReport.feePaid,
      rebateReceived: mockBacktestReport.rebateReceived,
      effectiveFee: mockBacktestReport.effectiveFee,
      slippageCost: mockBacktestReport.slippageCost,
      fundingCost: mockBacktestReport.fundingCost,
      withoutRebatePnL: mockBacktestReport.withoutRebatePnL,
      netPnLAfterAllCosts: mockBacktestReport.netPnLAfterAllCosts
    },
    rebateAudit,
    hedgeSummary: "virtual A/B only",
    permutationSummary: mockPermutationResult,
    blockPermutationSummary: "block permutation pValue 0.12",
    walkForwardSummary: "walk-forward verdict observe_only",
    slippageSensitivitySummary: "slippage verdict fragile",
    rebateSensitivitySummary: "rebate verdict watch",
    batchComparisonSummary: "batch top candidates 0",
    paperReplaySummary: "paper replay points available",
    experimentRegistrySummary: "experiment exp_test recorded",
    strategyVersionSummary: "trend_momentum@research-v1",
    marketRegimeCoverageSummary: "trend_up 50%, range 50%",
    tcaSummary: "TCA verdict warning",
    advancedCostScenarioSummary: "stress_cost rejected",
    portfolioRiskSummary: "risk verdict observe_only",
    researchArtifactSummary: "artifact hash abc",
    promotionGateSummary: "L1_RESEARCH_ONLY",
    institutionalReviewSummary: "institutional local review only",
    featureStoreCoverageSummary: "coverage 90%",
    signalRegistrySummary: "signals recorded",
    executionQualitySummary: "execution sensitive",
    strategyDecaySummary: "no decay",
    backtestPaperComparatorSummary: "paper pending",
    failureMemorySummary: "no open critical failures",
    researchAgentNotesSummary: "notes clean",
    humanReviewSummary: "pending user review",
    strategyPortfolioSummary: "portfolio lab pending",
    riskBudgetSummary: "budget pass",
    modelGovernanceSummary: "governance local research only",
    knownLimitations: ["synthetic data only", "not real exchange data"],
    multipleTestingLedger: mockScanResult.ledger,
    safetyStatus,
    liveReadinessScore: mockLiveReadiness,
    finalVerdict: "OBSERVE_ONLY",
    reasons: ["rebate_dependency_high"],
    nextRequiredActions: ["continue paper simulation", "collect more sample data"]
  };
}

test("Strategy Judgment Report markdown contains all required sections", () => {
  const markdown = generateStrategyJudgmentReportMarkdown(baseReport());
  for (const section of [
    "# Strategy Judgment Report",
    "## Safety Status",
    "## Data Quality",
    "## Strategy Summary",
    "## Backtest Result",
    "## Fee / Rebate / Slippage",
    "## Rebate Dependency Audit",
    "## Hedge Effectiveness",
    "## Out-of-sample",
    "## Permutation Test",
    "## Walk-forward Validation",
    "## Block Permutation",
    "## Slippage Sensitivity",
    "## Rebate Sensitivity",
    "## Batch Comparison",
    "## Paper Replay Summary",
    "## Experiment Registry",
    "## Strategy Version",
    "## Market Regime Coverage",
    "## Transaction Cost Analysis",
    "## Advanced Cost Scenarios",
    "## Portfolio Risk Constraints",
    "## Research Artifacts",
    "## Promotion Gate Result",
    "## Institutional Review Summary",
    "## Feature Store Coverage",
    "## Signal Registry Summary",
    "## Execution Quality Simulation",
    "## Strategy Decay Monitor",
    "## Backtest vs Paper Comparator",
    "## Failure Memory",
    "## Research Agent Notes",
    "## Human Review",
    "## Strategy Portfolio",
    "## Risk Budget",
    "## Model Governance Summary",
    "## Multiple Testing Ledger",
    "## Live Readiness Score",
    "## Final Verdict",
    "## Required Next Actions",
    "## Known Limitations"
  ]) {
    assert.ok(markdown.includes(section), section);
  }
});

test("Strategy Judgment Report avoids prohibited trade recommendation terms", () => {
  const markdown = generateStrategyJudgmentReportMarkdown({ ...baseReport(), strategyName: "BUY SELL LONG NOW SHORT NOW GO LIVE AUTO TRADE" });
  assert.equal(/\bBUY\b|\bSELL\b|LONG NOW|SHORT NOW|GO LIVE|AUTO TRADE/.test(markdown), false);
});

test("blocked safety status forces BLOCKED final verdict and rebate risk is visible", () => {
  const markdown = generateStrategyJudgmentReportMarkdown(baseReport(true));
  assert.ok(markdown.includes("SYSTEM BLOCKED"));
  assert.ok(markdown.includes("BLOCKED"));
  assert.ok(markdown.includes("rebate_dependency_high"));
  assert.ok(markdown.includes("strategy_only_profitable_with_rebate"));
});
