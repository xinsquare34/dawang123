import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";

export interface Phase35MetricSnapshot {
  cycleCount: number;
  winningCycleCount: number;
  losingCycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
  expectancyNet: number;
  profitFactorNet: number | null;
  profitFactorIntegrity: ProfitFactorIntegrityReport;
}

export interface Phase35OutcomeLeakageAuditReport {
  generatedAt: string;
  phase: "35";
  sourceReportPath: string;
  sourceCodePath: string;
  outcomeLeakageDetected: boolean;
  leakyFields: string[];
  leakyReviewReasons: string[];
  legacyOutcomeFiltered: Phase35MetricSnapshot;
  leakageFreePreTrade: Phase35MetricSnapshot;
  leakageImpact: {
    removedCycleCount: number;
    removedLossCount: number;
    removedNetPnl: number;
    apparentWinRateInflation: number;
    acceptedProfitFactorWasCapped: boolean;
  };
  correctedInterpretation:
    | "strategy_fails_without_outcome_filter"
    | "needs_more_data_without_outcome_filter"
    | "passes_without_outcome_filter";
  correctedPromotion: {
    maxAllowedStage: "research_only";
    apiAllowed: false;
    testnetAllowed: false;
    liveAllowed: false;
    reasons: string[];
  };
  verdict: "research_only";
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

interface V43ReportShape {
  candidateCycles?: HedgeCycle[];
  acceptedPrimaryCycles?: HedgeCycle[];
}

const OUTCOME_FIELDS = [
  "hedgeCycleNetWithoutRebate",
  "hedgeCycleNetPnl",
  "hedgeCycleGrossPnl",
  "totalFee",
  "grossExposure",
  "rebateDependencyPct"
];

function readJson(path: string): V43ReportShape {
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf8")) as V43ReportShape;
}

function metricSnapshot(cycles: HedgeCycle[]): Phase35MetricSnapshot {
  const metrics = computeHedgeCycleMetrics(cycles);
  return {
    cycleCount: cycles.length,
    winningCycleCount: cycles.filter((cycle) => cycle.hedgeCycleNetPnl > 0).length,
    losingCycleCount: cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    netPnl: cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    netWithoutRebate: cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0),
    expectancyNet: metrics.hedgeCycleExpectancyNet,
    profitFactorNet: metrics.hedgeCycleProfitFactorNet,
    profitFactorIntegrity: auditProfitFactorIntegrity({ cycles, scope: "hedge_cycle_primary" })
  };
}

function reviewCycleBody(sourceText: string): string {
  const match = sourceText.match(/function reviewCycleV43[\s\S]*?function noTradeFromReview/);
  return match?.[0] ?? sourceText;
}

function detectLeakyFields(sourceText: string): string[] {
  const body = reviewCycleBody(sourceText);
  return OUTCOME_FIELDS.filter((field) => body.includes(field));
}

function detectLeakyReasons(sourceText: string): string[] {
  const body = reviewCycleBody(sourceText);
  return [
    ...(body.includes("cycle_no_rebate_margin_too_thin") ? ["cycle_no_rebate_margin_too_thin"] : []),
    ...(body.includes("cycle_fee_to_gross_edge_too_high") ? ["cycle_fee_to_gross_edge_too_high"] : []),
    ...(body.includes("cycle_turnover_to_net_pnl_too_high") ? ["cycle_turnover_to_net_pnl_too_high"] : []),
    ...(body.includes("cycle_rebate_dependency_too_high") ? ["cycle_rebate_dependency_too_high"] : [])
  ];
}

export function buildPhase35OutcomeLeakageAuditReport(input: {
  sourceReportPath?: string;
  sourceCodePath?: string;
  report?: V43ReportShape;
  sourceText?: string;
} = {}): Phase35OutcomeLeakageAuditReport {
  const sourceReportPath = input.sourceReportPath ?? "k线数据分析/dual_account_replays_v4_3/relative_value_v4_3_replay.json";
  const sourceCodePath = input.sourceCodePath ?? "src/lib/relativeValueHedgeV43.ts";
  const source = input.report ?? readJson(sourceReportPath);
  const sourceText = input.sourceText ?? (existsSync(sourceCodePath) ? readFileSync(sourceCodePath, "utf8") : "");
  const candidateCycles = source.candidateCycles ?? [];
  const acceptedPrimaryCycles = source.acceptedPrimaryCycles ?? [];
  const legacyOutcomeFiltered = metricSnapshot(acceptedPrimaryCycles);
  const leakageFreePreTrade = metricSnapshot(candidateCycles);
  const leakyFields = detectLeakyFields(sourceText);
  const leakyReviewReasons = detectLeakyReasons(sourceText);
  const outcomeLeakageDetected = leakyFields.length > 0 || leakyReviewReasons.length > 0;
  const removedCycles = candidateCycles.filter((cycle) => !acceptedPrimaryCycles.some((accepted) => accepted.cycleId === cycle.cycleId));
  const removedLossCount = removedCycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length;
  const legacyWinRate = legacyOutcomeFiltered.cycleCount === 0 ? 0 : legacyOutcomeFiltered.winningCycleCount / legacyOutcomeFiltered.cycleCount;
  const correctedWinRate = leakageFreePreTrade.cycleCount === 0 ? 0 : leakageFreePreTrade.winningCycleCount / leakageFreePreTrade.cycleCount;
  const correctedInterpretation: Phase35OutcomeLeakageAuditReport["correctedInterpretation"] = leakageFreePreTrade.cycleCount === 0 ? "needs_more_data_without_outcome_filter"
    : leakageFreePreTrade.expectancyNet <= 0 || (leakageFreePreTrade.profitFactorNet ?? 0) < 1 ? "strategy_fails_without_outcome_filter"
      : "passes_without_outcome_filter";
  const warnings = [
    ...(outcomeLeakageDetected ? ["outcome_leakage_detected_in_v43_acceptance_review"] : []),
    ...(correctedInterpretation === "strategy_fails_without_outcome_filter" ? ["leakage_free_pretrade_candidate_pool_fails"] : []),
    ...(legacyOutcomeFiltered.profitFactorIntegrity.denominatorObserved ? [] : ["legacy_outcome_filtered_profit_factor_denominator_missing"]),
    "v43_outcome_filtered_artifacts_diagnostic_only",
    "no_api_no_testnet_no_live"
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "35",
    sourceReportPath,
    sourceCodePath,
    outcomeLeakageDetected,
    leakyFields,
    leakyReviewReasons,
    legacyOutcomeFiltered,
    leakageFreePreTrade,
    leakageImpact: {
      removedCycleCount: removedCycles.length,
      removedLossCount,
      removedNetPnl: removedCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
      apparentWinRateInflation: legacyWinRate - correctedWinRate,
      acceptedProfitFactorWasCapped: legacyOutcomeFiltered.profitFactorNet === null
    },
    correctedInterpretation,
    correctedPromotion: {
      maxAllowedStage: "research_only",
      apiAllowed: false,
      testnetAllowed: false,
      liveAllowed: false,
      reasons: [
        ...(outcomeLeakageDetected ? ["outcome_leakage_invalidates_v43_primary_promotion"] : []),
        ...(correctedInterpretation === "strategy_fails_without_outcome_filter" ? ["leakage_free_pretrade_pool_fails_profitability"] : []),
        "testnet_and_live_remain_forbidden"
      ]
    },
    verdict: "research_only",
    warnings,
    nextRequiredActions: [
      "replace_realized_pnl_based_acceptance_with_pretrade_only_cost_and_edge_estimates",
      "mark_v43_outcome_filtered_primary_results_diagnostic_only",
      "build_v4_4_leakage_free_relative_value_replay_before_any_paper_or_testnet_discussion",
      "keep_api_testnet_live_and_orders_disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase35OutcomeLeakageDossier(report: Phase35OutcomeLeakageAuditReport): string {
  return `# Phase 35 Outcome Leakage Audit

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 35 audits whether the v4.3 accepted primary HedgeCycle set was filtered using information that is only available after the cycle closes. The corrected view treats all pre-trade allowed candidate cycles as the leakage-free primary candidate pool.

## Leakage Detection
- Outcome leakage detected: ${String(report.outcomeLeakageDetected)}
- Leaky fields: ${report.leakyFields.join(", ") || "none"}
- Leaky review reasons: ${report.leakyReviewReasons.join(", ") || "none"}

## Legacy Outcome-Filtered Primary
- Cycles: ${report.legacyOutcomeFiltered.cycleCount}
- Wins: ${report.legacyOutcomeFiltered.winningCycleCount}
- Losses: ${report.legacyOutcomeFiltered.losingCycleCount}
- Net PnL: ${report.legacyOutcomeFiltered.netPnl}
- Net without rebate: ${report.legacyOutcomeFiltered.netWithoutRebate}
- Expectancy net: ${report.legacyOutcomeFiltered.expectancyNet}
- Profit factor net: ${report.legacyOutcomeFiltered.profitFactorNet ?? "null"}

## Leakage-Free Pre-Trade Candidate Pool
- Cycles: ${report.leakageFreePreTrade.cycleCount}
- Wins: ${report.leakageFreePreTrade.winningCycleCount}
- Losses: ${report.leakageFreePreTrade.losingCycleCount}
- Net PnL: ${report.leakageFreePreTrade.netPnl}
- Net without rebate: ${report.leakageFreePreTrade.netWithoutRebate}
- Expectancy net: ${report.leakageFreePreTrade.expectancyNet}
- Profit factor net: ${report.leakageFreePreTrade.profitFactorNet ?? "null"}

## Leakage Impact
- Removed cycles: ${report.leakageImpact.removedCycleCount}
- Removed losses: ${report.leakageImpact.removedLossCount}
- Removed net PnL: ${report.leakageImpact.removedNetPnl}
- Apparent win-rate inflation: ${report.leakageImpact.apparentWinRateInflation}

## Corrected Interpretation
${report.correctedInterpretation}.

## Corrected Promotion
Max allowed stage: ${report.correctedPromotion.maxAllowedStage}.
API allowed: ${String(report.correctedPromotion.apiAllowed)}.
Testnet allowed: ${String(report.correctedPromotion.testnetAllowed)}.
Live allowed: ${String(report.correctedPromotion.liveAllowed)}.
Reasons:
${report.correctedPromotion.reasons.map((reason) => `- ${reason}`).join("\n")}

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase35OutcomeLeakageAuditArtifacts(report = buildPhase35OutcomeLeakageAuditReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase35OutcomeLeakageAuditReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase35_outcome_leakage_audit.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase35_outcome_leakage_audit.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase35_outcome_leakage_audit.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase35OutcomeLeakageDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase35_outcome_leakage_audit", ...report }, null, 2)}\n`);
  return report;
}
