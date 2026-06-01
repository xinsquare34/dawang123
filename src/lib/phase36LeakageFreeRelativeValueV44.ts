import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";

export interface Phase36LeakageFreePolicy {
  policyId: "leakage_free_relative_value_v4_4";
  minEdgeToCostRatio: number;
  maxTargetNetExposurePct: number;
  minCycleCountForResearchPass: number;
  maxRebateContributionPct: number;
  requireNoRebateNetPositive: boolean;
}

export interface Phase36MonthBucket {
  month: string;
  cycleCount: number;
  losingCycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
}

export interface Phase36LeakageFreeRelativeValueV44Report {
  generatedAt: string;
  phase: "36";
  strategyVersion: "btc_eth_relative_value_hedge_v4_4_leakage_free";
  sourceReportPath: string;
  policy: Phase36LeakageFreePolicy;
  candidateCount: number;
  selectedCycleCount: number;
  selectedLossCount: number;
  selectedCycles: HedgeCycle[];
  selectedCycleIds: string[];
  metrics: HedgeCycleMetrics;
  profitFactorIntegrity: ProfitFactorIntegrityReport;
  rebateAudit: DualAccountRebateAudit;
  churnRisk: ChurnRiskReport;
  monthBuckets: Phase36MonthBucket[];
  preTradeOnlyChecks: {
    usesRealizedPnlForSelection: false;
    usesOutcomeFieldsForSelection: false;
    selectedByEdgeToCostOnly: true;
    selectedByNetExposureOnly: true;
  };
  researchChecks: {
    hasLossDenominator: boolean;
    expectancyPositive: boolean;
    profitFactorAboveOne: boolean;
    noRebateNetPositive: boolean;
    sampleLargeEnough: boolean;
    rebateDependencyAcceptable: boolean;
    churnAcceptable: boolean;
  };
  verdict: "research_pass_candidate" | "observe_only" | "needs_more_data" | "research_only";
  promotion: {
    maxAllowedStage: "research_only";
    apiAllowed: false;
    testnetAllowed: false;
    liveAllowed: false;
    reasons: string[];
  };
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

interface GateShape {
  timestamp?: number;
  edgeToCostRatio?: number;
  targetNetExposurePct?: number;
  verdict?: string;
}

interface V43ReportShape {
  candidateCycles?: HedgeCycle[];
  gates?: GateShape[];
}

export const DEFAULT_PHASE36_LEAKAGE_FREE_POLICY: Phase36LeakageFreePolicy = {
  policyId: "leakage_free_relative_value_v4_4",
  minEdgeToCostRatio: 3,
  maxTargetNetExposurePct: 0.08,
  minCycleCountForResearchPass: 30,
  maxRebateContributionPct: 0.5,
  requireNoRebateNetPositive: true
};

function readSourceReport(path: string): V43ReportShape {
  return JSON.parse(readFileSync(path, "utf8")) as V43ReportShape;
}

function normalizeTimestamp(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizeTimestamp(timestamp)).toISOString().slice(0, 7);
}

function buildGateMap(gates: GateShape[]): Map<number, GateShape> {
  return new Map(gates.flatMap((gate) => typeof gate.timestamp === "number" ? [[gate.timestamp, gate] as const] : []));
}

function rebateContributionPct(cycles: HedgeCycle[], netPnl: number): number {
  const totalRebate = cycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  return Math.abs(netPnl) < 1e-9 ? Infinity : totalRebate / Math.abs(netPnl);
}

function buildMonthBuckets(cycles: HedgeCycle[]): Phase36MonthBucket[] {
  const months = [...new Set(cycles.map((cycle) => monthFromTimestamp(cycle.openTime)))].sort();
  return months.map((month) => {
    const bucket = cycles.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    return {
      month,
      cycleCount: bucket.length,
      losingCycleCount: bucket.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
      netPnl: bucket.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
      netWithoutRebate: bucket.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0)
    };
  });
}

export function buildPhase36LeakageFreeRelativeValueV44Report(input: {
  sourceReportPath?: string;
  report?: V43ReportShape;
  policy?: Partial<Phase36LeakageFreePolicy>;
} = {}): Phase36LeakageFreeRelativeValueV44Report {
  const sourceReportPath = input.sourceReportPath ?? "k线数据分析/dual_account_replays_v4_3/relative_value_v4_3_replay.json";
  const source = input.report ?? readSourceReport(sourceReportPath);
  const policy = { ...DEFAULT_PHASE36_LEAKAGE_FREE_POLICY, ...input.policy };
  const candidateCycles = source.candidateCycles ?? [];
  const gateByTimestamp = buildGateMap(source.gates ?? []);
  const selectedCycles = candidateCycles.filter((cycle) => {
    const gate = gateByTimestamp.get(cycle.openTime);
    return (gate?.edgeToCostRatio ?? 0) >= policy.minEdgeToCostRatio
      && (gate?.targetNetExposurePct ?? 1) <= policy.maxTargetNetExposurePct;
  });
  const metrics = computeHedgeCycleMetrics(selectedCycles);
  const profitFactorIntegrity = auditProfitFactorIntegrity({ cycles: selectedCycles, scope: "hedge_cycle_primary" });
  const rebateAudit = auditDualAccountRebateDependency(selectedCycles);
  const netPnl = selectedCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const netWithoutRebate = selectedCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const rebatePct = rebateContributionPct(selectedCycles, netPnl);
  const churnRisk = evaluateChurnRisk({
    cycleCount: selectedCycles.length,
    grossTurnover: selectedCycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl,
    feeTotal: selectedCycles.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: selectedCycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: selectedCycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const researchChecks = {
    hasLossDenominator: profitFactorIntegrity.denominatorObserved,
    expectancyPositive: metrics.hedgeCycleExpectancyNet > 0,
    profitFactorAboveOne: (metrics.hedgeCycleProfitFactorNet ?? 0) > 1,
    noRebateNetPositive: !policy.requireNoRebateNetPositive || netWithoutRebate > 0,
    sampleLargeEnough: selectedCycles.length >= policy.minCycleCountForResearchPass,
    rebateDependencyAcceptable: rebatePct <= policy.maxRebateContributionPct && !["high", "extreme"].includes(rebateAudit.dependencyLevel),
    churnAcceptable: !["high", "extreme"].includes(churnRisk.churnRiskLevel)
  };
  const cleanButSmall = researchChecks.hasLossDenominator
    && researchChecks.expectancyPositive
    && researchChecks.profitFactorAboveOne
    && researchChecks.noRebateNetPositive
    && researchChecks.churnAcceptable;
  const allPass = cleanButSmall && researchChecks.sampleLargeEnough && researchChecks.rebateDependencyAcceptable;
  const verdict: Phase36LeakageFreeRelativeValueV44Report["verdict"] = allPass ? "research_pass_candidate"
    : cleanButSmall ? "needs_more_data"
      : selectedCycles.length > 0 ? "observe_only"
        : "research_only";
  const warnings = [
    ...(researchChecks.hasLossDenominator ? [] : ["phase36_loss_denominator_missing"]),
    ...(researchChecks.expectancyPositive ? [] : ["phase36_expectancy_not_positive"]),
    ...(researchChecks.profitFactorAboveOne ? [] : ["phase36_profit_factor_not_above_one"]),
    ...(researchChecks.noRebateNetPositive ? [] : ["phase36_no_rebate_net_not_positive"]),
    ...(researchChecks.sampleLargeEnough ? [] : ["phase36_sample_below_research_pass_threshold"]),
    ...(researchChecks.rebateDependencyAcceptable ? [] : ["phase36_rebate_dependency_not_acceptable"]),
    ...(researchChecks.churnAcceptable ? [] : ["phase36_churn_not_acceptable"]),
    "leakage_free_result_not_live",
    "no_api_no_testnet_no_live"
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "36",
    strategyVersion: "btc_eth_relative_value_hedge_v4_4_leakage_free",
    sourceReportPath,
    policy,
    candidateCount: candidateCycles.length,
    selectedCycleCount: selectedCycles.length,
    selectedLossCount: selectedCycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    selectedCycles,
    selectedCycleIds: selectedCycles.map((cycle) => cycle.cycleId),
    metrics,
    profitFactorIntegrity,
    rebateAudit,
    churnRisk,
    monthBuckets: buildMonthBuckets(selectedCycles),
    preTradeOnlyChecks: {
      usesRealizedPnlForSelection: false,
      usesOutcomeFieldsForSelection: false,
      selectedByEdgeToCostOnly: true,
      selectedByNetExposureOnly: true
    },
    researchChecks,
    verdict,
    promotion: {
      maxAllowedStage: "research_only",
      apiAllowed: false,
      testnetAllowed: false,
      liveAllowed: false,
      reasons: [
        ...(verdict !== "research_pass_candidate" ? ["phase36_research_pass_not_achieved"] : []),
        ...(researchChecks.rebateDependencyAcceptable ? [] : ["rebate_dependency_or_contribution_not_acceptable"]),
        ...(researchChecks.sampleLargeEnough ? [] : ["sample_size_too_small_for_promotion"]),
        "testnet_and_live_remain_forbidden"
      ]
    },
    warnings,
    nextRequiredActions: [
      "expand_or_repair_leakage_free_pretrade_signal_until_sample_size_and_rebate_dependency_pass",
      "do_not_restore_outcome_based_acceptance",
      "keep_v43_outcome_filtered_results_diagnostic_only",
      "keep_api_testnet_live_and_orders_disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase36LeakageFreeRelativeValueV44Dossier(report: Phase36LeakageFreeRelativeValueV44Report): string {
  return `# Phase 36 Leakage-Free Relative Value Hedge v4.4

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 36 rebuilds the v4.3 acceptance layer as a pre-trade-only selector. It uses edge-to-cost ratio and target net exposure from the pre-trade gate, and it does not use realized HedgeCycle PnL or realized no-rebate PnL for selection.

## Policy
- Min edge-to-cost ratio: ${report.policy.minEdgeToCostRatio}
- Max target net exposure pct: ${report.policy.maxTargetNetExposurePct}
- Min cycle count for research pass: ${report.policy.minCycleCountForResearchPass}
- Max rebate contribution pct: ${report.policy.maxRebateContributionPct}

## Results
- Candidate cycles: ${report.candidateCount}
- Selected cycles: ${report.selectedCycleCount}
- Selected losses: ${report.selectedLossCount}
- Expectancy net: ${report.metrics.hedgeCycleExpectancyNet}
- Profit factor net: ${report.metrics.hedgeCycleProfitFactorNet ?? "null"}
- Net without rebate: ${report.selectedCycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0)}
- Rebate dependency: ${report.rebateAudit.dependencyLevel}
- Churn risk: ${report.churnRisk.churnRiskLevel}

## Month Buckets
${report.monthBuckets.map((bucket) => `- ${bucket.month}: cycles=${bucket.cycleCount}, losses=${bucket.losingCycleCount}, net=${bucket.netPnl}, netWithoutRebate=${bucket.netWithoutRebate}`).join("\n") || "- none"}

## Research Checks
${Object.entries(report.researchChecks).map(([key, value]) => `- ${key}: ${String(value)}`).join("\n")}

## Verdict
${report.verdict}.

## Promotion
Max allowed stage: ${report.promotion.maxAllowedStage}.
API allowed: ${String(report.promotion.apiAllowed)}.
Testnet allowed: ${String(report.promotion.testnetAllowed)}.
Live allowed: ${String(report.promotion.liveAllowed)}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase36LeakageFreeRelativeValueV44Artifacts(report = buildPhase36LeakageFreeRelativeValueV44Report(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
  selectedCyclesPath?: string;
} = {}): Phase36LeakageFreeRelativeValueV44Report {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase36_leakage_free_relative_value_v4_4.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase36_leakage_free_relative_value_v4_4.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase36_leakage_free_relative_value_v4_4.json";
  const selectedCyclesPath = paths.selectedCyclesPath ?? "k线数据分析/dual_account_replays_v4_4/hedge_cycle_journal.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  mkdirSync(dirname(selectedCyclesPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase36LeakageFreeRelativeValueV44Dossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase36_leakage_free_relative_value_v4_4", ...report }, null, 2)}\n`);
  writeFileSync(selectedCyclesPath, `${JSON.stringify(report.selectedCycles, null, 2)}\n`);
  return report;
}
