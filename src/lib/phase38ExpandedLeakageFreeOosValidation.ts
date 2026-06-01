import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";

export interface Phase38LeakageFreeOosPolicy {
  policyId: string;
  minEdgeToCostRatio: number;
  maxTargetNetExposurePct: number;
  minimumCycleCount: number;
  minimumSelectedMonths: number;
  maxRebateContributionPct: number;
}

export interface Phase38MonthlyValidation {
  month: string;
  candidateCount: number;
  selectedCycleCount: number;
  selectedLossCount: number;
  netPnl: number;
  netWithoutRebate: number;
  totalRebate: number;
  profitFactorNet: number | null;
  expectancyNet: number;
  rebateContributionPct: number | null;
  verdict: "pass" | "warning" | "no_selected_cycles" | "reject";
}

export interface Phase38ExpandedLeakageFreeOosValidationReport {
  generatedAt: string;
  phase: "38";
  sourceReportPath: string;
  policy: Phase38LeakageFreeOosPolicy;
  candidateCount: number;
  selectedCycleCount: number;
  selectedLossCount: number;
  selectedMonthCount: number;
  observedMonths: string[];
  monthlyValidation: Phase38MonthlyValidation[];
  aggregate: {
    netPnl: number;
    netWithoutRebate: number;
    totalRebate: number;
    profitFactorNet: number | null;
    expectancyNet: number;
    rebateContributionPct: number | null;
  };
  validationChecks: {
    preTradeOnlySelection: true;
    hasLossDenominator: boolean;
    sampleLargeEnough: boolean;
    monthCoverageEnough: boolean;
    profitFactorAboveOne: boolean;
    noRebateNetPositive: boolean;
    rebateContributionAcceptable: boolean;
  };
  conclusion: "promising_but_under_sampled" | "fails_oos_validation" | "oos_research_pass_candidate";
  verdict: "research_only";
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
}

interface SourceReportShape {
  candidateCycles?: HedgeCycle[];
  gates?: GateShape[];
}

export const DEFAULT_PHASE38_POLICY: Phase38LeakageFreeOosPolicy = {
  policyId: "phase37_edge_2_75_max_exposure_0_04_oos",
  minEdgeToCostRatio: 2.75,
  maxTargetNetExposurePct: 0.04,
  minimumCycleCount: 30,
  minimumSelectedMonths: 6,
  maxRebateContributionPct: 0.5
};

function readSource(path: string): SourceReportShape {
  return JSON.parse(readFileSync(path, "utf8")) as SourceReportShape;
}

function normalizeTimestamp(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizeTimestamp(timestamp)).toISOString().slice(0, 7);
}

function gateMap(gates: GateShape[]): Map<number, GateShape> {
  return new Map(gates.flatMap((gate) => typeof gate.timestamp === "number" ? [[gate.timestamp, gate] as const] : []));
}

function profitFactor(cycles: HedgeCycle[]): number | null {
  const positive = cycles.filter((cycle) => cycle.hedgeCycleNetPnl > 0).reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const negative = Math.abs(cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0));
  return negative === 0 ? null : positive / negative;
}

function rebateContribution(totalRebate: number, netPnl: number): number | null {
  return Math.abs(netPnl) < 1e-9 ? null : totalRebate / Math.abs(netPnl);
}

function aggregate(cycles: HedgeCycle[]): Phase38ExpandedLeakageFreeOosValidationReport["aggregate"] {
  const netPnl = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const netWithoutRebate = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const totalRebate = cycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  return {
    netPnl,
    netWithoutRebate,
    totalRebate,
    profitFactorNet: profitFactor(cycles),
    expectancyNet: cycles.length === 0 ? 0 : netPnl / cycles.length,
    rebateContributionPct: rebateContribution(totalRebate, netPnl)
  };
}

function monthlyVerdict(month: Phase38MonthlyValidation, policy: Phase38LeakageFreeOosPolicy): Phase38MonthlyValidation["verdict"] {
  if (month.selectedCycleCount === 0) return "no_selected_cycles";
  if (month.netWithoutRebate <= 0 || (month.profitFactorNet ?? 0) <= 1) return "reject";
  if (month.rebateContributionPct === null || month.rebateContributionPct > policy.maxRebateContributionPct || month.selectedCycleCount < 3) return "warning";
  return "pass";
}

export function buildPhase38ExpandedLeakageFreeOosValidationReport(input: {
  sourceReportPath?: string;
  report?: SourceReportShape;
  policy?: Partial<Phase38LeakageFreeOosPolicy>;
} = {}): Phase38ExpandedLeakageFreeOosValidationReport {
  const sourceReportPath = input.sourceReportPath ?? "k线数据分析/dual_account_replays_v4_3/relative_value_v4_3_replay.json";
  const source = input.report ?? readSource(sourceReportPath);
  const policy = { ...DEFAULT_PHASE38_POLICY, ...input.policy };
  const gates = gateMap(source.gates ?? []);
  const candidateCycles = source.candidateCycles ?? [];
  const selectedCycles = candidateCycles.filter((cycle) => {
    const gate = gates.get(cycle.openTime);
    return (gate?.edgeToCostRatio ?? 0) >= policy.minEdgeToCostRatio
      && (gate?.targetNetExposurePct ?? 1) <= policy.maxTargetNetExposurePct;
  });
  const observedMonths = [...new Set(candidateCycles.map((cycle) => monthFromTimestamp(cycle.openTime)))].sort();
  const monthlyValidation = observedMonths.map((month) => {
    const candidates = candidateCycles.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    const selected = selectedCycles.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    const totals = aggregate(selected);
    const row: Phase38MonthlyValidation = {
      month,
      candidateCount: candidates.length,
      selectedCycleCount: selected.length,
      selectedLossCount: selected.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
      netPnl: totals.netPnl,
      netWithoutRebate: totals.netWithoutRebate,
      totalRebate: totals.totalRebate,
      profitFactorNet: totals.profitFactorNet,
      expectancyNet: totals.expectancyNet,
      rebateContributionPct: totals.rebateContributionPct,
      verdict: "warning"
    };
    return { ...row, verdict: monthlyVerdict(row, policy) };
  });
  const totals = aggregate(selectedCycles);
  const validationChecks = {
    preTradeOnlySelection: true as const,
    hasLossDenominator: selectedCycles.some((cycle) => cycle.hedgeCycleNetPnl < 0),
    sampleLargeEnough: selectedCycles.length >= policy.minimumCycleCount,
    monthCoverageEnough: monthlyValidation.filter((month) => month.selectedCycleCount > 0).length >= policy.minimumSelectedMonths,
    profitFactorAboveOne: (totals.profitFactorNet ?? 0) > 1,
    noRebateNetPositive: totals.netWithoutRebate > 0,
    rebateContributionAcceptable: totals.rebateContributionPct !== null && totals.rebateContributionPct <= policy.maxRebateContributionPct
  };
  const hardPass = validationChecks.hasLossDenominator
    && validationChecks.sampleLargeEnough
    && validationChecks.monthCoverageEnough
    && validationChecks.profitFactorAboveOne
    && validationChecks.noRebateNetPositive
    && validationChecks.rebateContributionAcceptable;
  const promising = validationChecks.hasLossDenominator
    && validationChecks.profitFactorAboveOne
    && validationChecks.noRebateNetPositive
    && validationChecks.rebateContributionAcceptable;
  const conclusion: Phase38ExpandedLeakageFreeOosValidationReport["conclusion"] = hardPass ? "oos_research_pass_candidate"
    : promising ? "promising_but_under_sampled"
      : "fails_oos_validation";
  const warnings = [
    ...(validationChecks.hasLossDenominator ? [] : ["phase38_loss_denominator_missing"]),
    ...(validationChecks.sampleLargeEnough ? [] : ["phase38_sample_below_threshold"]),
    ...(validationChecks.monthCoverageEnough ? [] : ["phase38_selected_month_coverage_too_sparse"]),
    ...(validationChecks.profitFactorAboveOne ? [] : ["phase38_profit_factor_not_above_one"]),
    ...(validationChecks.noRebateNetPositive ? [] : ["phase38_no_rebate_net_not_positive"]),
    ...(validationChecks.rebateContributionAcceptable ? [] : ["phase38_rebate_contribution_not_acceptable"]),
    "phase38_research_only_no_api_no_testnet_no_live"
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "38",
    sourceReportPath,
    policy,
    candidateCount: candidateCycles.length,
    selectedCycleCount: selectedCycles.length,
    selectedLossCount: selectedCycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    selectedMonthCount: monthlyValidation.filter((month) => month.selectedCycleCount > 0).length,
    observedMonths,
    monthlyValidation,
    aggregate: totals,
    validationChecks,
    conclusion,
    verdict: "research_only",
    promotion: {
      maxAllowedStage: "research_only",
      apiAllowed: false,
      testnetAllowed: false,
      liveAllowed: false,
      reasons: [
        ...(hardPass ? [] : ["phase38_oos_research_pass_not_achieved"]),
        "phase38_is_offline_research_only",
        "api_testnet_live_and_orders_remain_disabled"
      ]
    },
    warnings,
    nextRequiredActions: [
      "increase BTC and ETH 15m OOS coverage for the same pre-trade-only policy",
      "do not select cycles using realized PnL or realized no-rebate outcomes",
      "require enough selected months and real losing HedgeCycles before any paper expansion",
      "keep API, testnet, live, and automated execution disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase38ExpandedLeakageFreeOosValidationDossier(report: Phase38ExpandedLeakageFreeOosValidationReport): string {
  return `# Phase 38 Expanded Leakage-Free OOS Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 38 validates the Phase 37 best pre-trade-only policy across the expanded BTC/ETH 15m OOS month set. Selection uses only edge-to-cost ratio and target net exposure, not realized HedgeCycle PnL, no-rebate PnL, rebate contribution, or profit factor.

## Policy
- Policy: ${report.policy.policyId}
- Min edge-to-cost ratio: ${report.policy.minEdgeToCostRatio}
- Max target net exposure pct: ${report.policy.maxTargetNetExposurePct}
- Minimum cycle count: ${report.policy.minimumCycleCount}
- Minimum selected months: ${report.policy.minimumSelectedMonths}

## Aggregate Result
- Candidate cycles: ${report.candidateCount}
- Selected cycles: ${report.selectedCycleCount}
- Selected losses: ${report.selectedLossCount}
- Selected months: ${report.selectedMonthCount}
- Profit factor net: ${report.aggregate.profitFactorNet ?? "null"}
- Expectancy net: ${report.aggregate.expectancyNet}
- Net without rebate: ${report.aggregate.netWithoutRebate}
- Rebate contribution pct: ${report.aggregate.rebateContributionPct ?? "null"}

## Monthly Validation
${report.monthlyValidation.map((month) => `- ${month.month}: candidates=${month.candidateCount}, selected=${month.selectedCycleCount}, losses=${month.selectedLossCount}, pf=${month.profitFactorNet ?? "null"}, noRebate=${month.netWithoutRebate}, verdict=${month.verdict}`).join("\n")}

## Validation Checks
${Object.entries(report.validationChecks).map(([key, value]) => `- ${key}: ${String(value)}`).join("\n")}

## Conclusion
${report.conclusion}. The result remains ${report.verdict}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase38ExpandedLeakageFreeOosValidationArtifacts(report = buildPhase38ExpandedLeakageFreeOosValidationReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase38ExpandedLeakageFreeOosValidationReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase38_expanded_leakage_free_oos_validation.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase38_expanded_leakage_free_oos_validation.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase38_expanded_leakage_free_oos_validation.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase38ExpandedLeakageFreeOosValidationDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase38_expanded_leakage_free_oos_validation", ...report }, null, 2)}\n`);
  return report;
}
