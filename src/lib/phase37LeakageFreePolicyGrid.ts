import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";

export interface Phase37PolicyGridResult {
  policyId: string;
  minEdgeToCostRatio: number;
  maxTargetNetExposurePct: number;
  cycleCount: number;
  lossCount: number;
  netPnl: number;
  netWithoutRebate: number;
  profitFactorNet: number | null;
  expectancyNet: number;
  rebateContributionPct: number | null;
  passesLossDenominator: boolean;
  passesProfitFactor: boolean;
  passesNoRebateNet: boolean;
  passesRebateContribution: boolean;
  passesMinimumSample: boolean;
  verdict: "candidate_but_too_small" | "diagnostic_only" | "reject";
}

export interface Phase37LeakageFreePolicyGridReport {
  generatedAt: string;
  phase: "37";
  sourceReportPath: string;
  candidateCount: number;
  minimumSample: number;
  gridResults: Phase37PolicyGridResult[];
  bestNonRebateDependentPolicy: Phase37PolicyGridResult | null;
  conclusion:
    | "promising_but_sample_too_small"
    | "no_leakage_free_policy_survives"
    | "needs_expanded_oos_validation";
  verdict: "research_only";
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

interface GateShape {
  timestamp?: number;
  edgeToCostRatio?: number;
  targetNetExposurePct?: number;
}

interface V43ReportShape {
  candidateCycles?: HedgeCycle[];
  gates?: GateShape[];
}

function readSource(path: string): V43ReportShape {
  return JSON.parse(readFileSync(path, "utf8")) as V43ReportShape;
}

function gateMap(gates: GateShape[]): Map<number, GateShape> {
  return new Map(gates.flatMap((gate) => typeof gate.timestamp === "number" ? [[gate.timestamp, gate] as const] : []));
}

function profitFactor(cycles: HedgeCycle[]): number | null {
  const positive = cycles.filter((cycle) => cycle.hedgeCycleNetPnl > 0).reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const negative = Math.abs(cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0));
  return negative === 0 ? null : positive / negative;
}

function evaluatePolicy(input: { cycles: HedgeCycle[]; gates: Map<number, GateShape>; edge: number; maxExposure: number; minimumSample: number }): Phase37PolicyGridResult {
  const selected = input.cycles.filter((cycle) => {
    const gate = input.gates.get(cycle.openTime);
    return (gate?.edgeToCostRatio ?? 0) >= input.edge && (gate?.targetNetExposurePct ?? 1) <= input.maxExposure;
  });
  const netPnl = selected.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const netWithoutRebate = selected.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
  const totalRebate = selected.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  const pf = profitFactor(selected);
  const rebateContributionPct = Math.abs(netPnl) < 1e-9 ? null : totalRebate / Math.abs(netPnl);
  const passesLossDenominator = selected.some((cycle) => cycle.hedgeCycleNetPnl < 0);
  const passesProfitFactor = (pf ?? 0) > 1;
  const passesNoRebateNet = netWithoutRebate > 0;
  const passesRebateContribution = rebateContributionPct !== null && rebateContributionPct <= 0.5;
  const passesMinimumSample = selected.length >= input.minimumSample;
  const viableButSmall = passesLossDenominator && passesProfitFactor && passesNoRebateNet && passesRebateContribution;
  return {
    policyId: `edge_${input.edge}_max_exposure_${input.maxExposure}`,
    minEdgeToCostRatio: input.edge,
    maxTargetNetExposurePct: input.maxExposure,
    cycleCount: selected.length,
    lossCount: selected.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    netPnl,
    netWithoutRebate,
    profitFactorNet: pf,
    expectancyNet: selected.length === 0 ? 0 : netPnl / selected.length,
    rebateContributionPct,
    passesLossDenominator,
    passesProfitFactor,
    passesNoRebateNet,
    passesRebateContribution,
    passesMinimumSample,
    verdict: viableButSmall && !passesMinimumSample ? "candidate_but_too_small" : viableButSmall ? "diagnostic_only" : "reject"
  };
}

export function buildPhase37LeakageFreePolicyGridReport(input: {
  sourceReportPath?: string;
  report?: V43ReportShape;
  minimumSample?: number;
} = {}): Phase37LeakageFreePolicyGridReport {
  const sourceReportPath = input.sourceReportPath ?? "k线数据分析/dual_account_replays_v4_3/relative_value_v4_3_replay.json";
  const source = input.report ?? readSource(sourceReportPath);
  const cycles = source.candidateCycles ?? [];
  const gates = gateMap(source.gates ?? []);
  const minimumSample = input.minimumSample ?? 30;
  const edgeValues = [2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 4, 5];
  const exposureValues = [0.04, 0.05, 0.06, 0.07, 0.08, 0.1];
  const gridResults = edgeValues.flatMap((edge) => exposureValues.map((maxExposure) => evaluatePolicy({ cycles, gates, edge, maxExposure, minimumSample })));
  const viable = gridResults
    .filter((result) => result.passesLossDenominator && result.passesProfitFactor && result.passesNoRebateNet && result.passesRebateContribution)
    .sort((left, right) => (right.cycleCount - left.cycleCount) || ((right.profitFactorNet ?? 0) - (left.profitFactorNet ?? 0)));
  const bestNonRebateDependentPolicy = viable[0] ?? null;
  const conclusion: Phase37LeakageFreePolicyGridReport["conclusion"] = bestNonRebateDependentPolicy && bestNonRebateDependentPolicy.passesMinimumSample ? "needs_expanded_oos_validation"
    : bestNonRebateDependentPolicy ? "promising_but_sample_too_small"
      : "no_leakage_free_policy_survives";
  return {
    generatedAt: new Date().toISOString(),
    phase: "37",
    sourceReportPath,
    candidateCount: cycles.length,
    minimumSample,
    gridResults,
    bestNonRebateDependentPolicy,
    conclusion,
    verdict: "research_only",
    warnings: [
      ...(bestNonRebateDependentPolicy ? [] : ["no_non_rebate_dependent_policy_found"]),
      ...(bestNonRebateDependentPolicy && !bestNonRebateDependentPolicy.passesMinimumSample ? ["best_policy_sample_below_threshold"] : []),
      "grid_search_is_diagnostic_not_promotion",
      "no_api_no_testnet_no_live"
    ],
    nextRequiredActions: [
      "expand_oos_months_for_best_leakage_free_policy_before_any_paper_or_testnet_discussion",
      "do_not_use_grid_search_as_final_strategy_selection_without_oos_validation",
      "keep_v43_outcome_filtered_results_diagnostic_only",
      "keep_api_testnet_live_and_orders_disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase37LeakageFreePolicyGridDossier(report: Phase37LeakageFreePolicyGridReport): string {
  const best = report.bestNonRebateDependentPolicy;
  return `# Phase 37 Leakage-Free Policy Grid

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 37 runs a pre-trade-only policy grid over v4.3 candidate cycles. It does not use realized PnL for selection and does not authorize paper promotion, testnet, API, or live execution.

## Best Non-Rebate-Dependent Policy
${best ? `Policy: ${best.policyId}
Cycles: ${best.cycleCount}
Losses: ${best.lossCount}
Profit factor net: ${best.profitFactorNet ?? "null"}
Expectancy net: ${best.expectancyNet}
Net without rebate: ${best.netWithoutRebate}
Rebate contribution pct: ${best.rebateContributionPct ?? "null"}
Verdict: ${best.verdict}` : "No viable policy found."}

## Conclusion
${report.conclusion}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase37LeakageFreePolicyGridArtifacts(report = buildPhase37LeakageFreePolicyGridReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase37LeakageFreePolicyGridReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase37_leakage_free_policy_grid.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase37_leakage_free_policy_grid.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase37_leakage_free_policy_grid.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase37LeakageFreePolicyGridDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase37_leakage_free_policy_grid", ...report }, null, 2)}\n`);
  return report;
}
