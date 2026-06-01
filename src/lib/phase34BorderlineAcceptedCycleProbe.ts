import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";

export interface Phase34ProbePolicy {
  policyId: string;
  minCycleNetWithoutRebate: number;
  maxCycleRebateDependencyPct: number;
  maxCycleFeeToGrossEdgeRatio: number;
  maxCycleTurnoverToNetPnlRatio: number;
  diagnosticOnly: boolean;
}

export interface Phase34ProbeResult {
  policyId: string;
  acceptedCount: number;
  losingCount: number;
  netPnl: number;
  netWithoutRebate: number;
  profitFactorNet: number | null;
  expectancyNet: number;
  profitFactorIntegrity: ProfitFactorIntegrityReport;
  noRebateSurvivalViolationCount: number;
  rebateDependency: DualAccountRebateAudit["dependencyLevel"];
  churnRisk: ChurnRiskReport["churnRiskLevel"];
  maxLossNet: number;
  verdict: "safe_but_no_denominator" | "diagnostic_loss_denominator" | "unsafe_relaxation" | "insufficient_sample";
  warnings: string[];
}

export interface Phase34BorderlineAcceptedCycleProbeReport {
  generatedAt: string;
  phase: "34";
  sourceReportPath: string;
  candidateCount: number;
  baselineAcceptedCount: number;
  baselineLossDenominatorObserved: boolean;
  probePolicies: Phase34ProbePolicy[];
  probeResults: Phase34ProbeResult[];
  firstLossDenominatorPolicyId: string | null;
  structuralFinding:
    | "per_cycle_no_rebate_survival_blocks_loss_denominator"
    | "loss_denominator_observable_without_breaking_no_rebate_gate"
    | "insufficient_candidate_pool";
  verdict: "research_only";
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

interface V43ReportShape {
  candidateCycles?: HedgeCycle[];
  acceptedPrimaryCycles?: HedgeCycle[];
}

export const PHASE34_DEFAULT_PROBE_POLICIES: Phase34ProbePolicy[] = [
  {
    policyId: "baseline_current_gate",
    minCycleNetWithoutRebate: 0.1,
    maxCycleRebateDependencyPct: 0.65,
    maxCycleFeeToGrossEdgeRatio: 0.67,
    maxCycleTurnoverToNetPnlRatio: 530,
    diagnosticOnly: false
  },
  {
    policyId: "borderline_zero_no_rebate_floor",
    minCycleNetWithoutRebate: 0,
    maxCycleRebateDependencyPct: 0.65,
    maxCycleFeeToGrossEdgeRatio: 0.67,
    maxCycleTurnoverToNetPnlRatio: 530,
    diagnosticOnly: true
  },
  {
    policyId: "diagnostic_minus_1_no_rebate_floor",
    minCycleNetWithoutRebate: -1,
    maxCycleRebateDependencyPct: 0.65,
    maxCycleFeeToGrossEdgeRatio: 0.67,
    maxCycleTurnoverToNetPnlRatio: 530,
    diagnosticOnly: true
  },
  {
    policyId: "diagnostic_minus_1_5_no_rebate_floor",
    minCycleNetWithoutRebate: -1.5,
    maxCycleRebateDependencyPct: 0.65,
    maxCycleFeeToGrossEdgeRatio: 0.67,
    maxCycleTurnoverToNetPnlRatio: 530,
    diagnosticOnly: true
  },
  {
    policyId: "unsafe_deep_negative_no_rebate_floor",
    minCycleNetWithoutRebate: -3,
    maxCycleRebateDependencyPct: 0.65,
    maxCycleFeeToGrossEdgeRatio: 0.67,
    maxCycleTurnoverToNetPnlRatio: 530,
    diagnosticOnly: true
  }
];

function safeRatio(numerator: number, denominator: number): number {
  return denominator === 0 ? Infinity : numerator / Math.abs(denominator);
}

function readSourceReport(path: string): V43ReportShape {
  return JSON.parse(readFileSync(path, "utf8")) as V43ReportShape;
}

function passesPolicy(cycle: HedgeCycle, policy: Phase34ProbePolicy): boolean {
  return cycle.hedgeCycleNetWithoutRebate >= policy.minCycleNetWithoutRebate
    && cycle.rebateDependencyPct <= policy.maxCycleRebateDependencyPct
    && safeRatio(cycle.totalFee, cycle.hedgeCycleGrossPnl) <= policy.maxCycleFeeToGrossEdgeRatio
    && safeRatio(cycle.grossExposure, cycle.hedgeCycleNetPnl) <= policy.maxCycleTurnoverToNetPnlRatio;
}

function evaluateProbePolicy(cycles: HedgeCycle[], policy: Phase34ProbePolicy): Phase34ProbeResult {
  const accepted = cycles.filter((cycle) => passesPolicy(cycle, policy));
  const metrics = computeHedgeCycleMetrics(accepted);
  const profitFactorIntegrity = auditProfitFactorIntegrity({ cycles: accepted, scope: "hedge_cycle_primary" });
  const rebateAudit = auditDualAccountRebateDependency(accepted);
  const churnRisk = evaluateChurnRisk({
    cycleCount: accepted.length,
    grossTurnover: accepted.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: accepted.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: accepted.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: accepted.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: accepted.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const noRebateSurvivalViolationCount = accepted.filter((cycle) => cycle.hedgeCycleNetWithoutRebate < 0).length;
  const warnings = [
    ...(profitFactorIntegrity.denominatorObserved ? [] : ["loss_denominator_missing"]),
    ...(noRebateSurvivalViolationCount > 0 ? ["no_rebate_survival_violated_by_probe"] : []),
    ...(["high", "extreme"].includes(rebateAudit.dependencyLevel) ? ["rebate_dependency_not_clean"] : []),
    ...(["high", "extreme"].includes(churnRisk.churnRiskLevel) ? ["churn_not_clean"] : []),
    ...(policy.diagnosticOnly ? ["diagnostic_only_not_promotable"] : [])
  ];
  const verdict: Phase34ProbeResult["verdict"] = accepted.length === 0 ? "insufficient_sample"
    : noRebateSurvivalViolationCount > 0 && profitFactorIntegrity.denominatorObserved ? "diagnostic_loss_denominator"
      : noRebateSurvivalViolationCount > 0 ? "unsafe_relaxation"
        : profitFactorIntegrity.denominatorObserved ? "diagnostic_loss_denominator"
          : "safe_but_no_denominator";
  return {
    policyId: policy.policyId,
    acceptedCount: accepted.length,
    losingCount: accepted.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    netPnl: accepted.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    netWithoutRebate: accepted.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0),
    profitFactorNet: metrics.hedgeCycleProfitFactorNet,
    expectancyNet: metrics.hedgeCycleExpectancyNet,
    profitFactorIntegrity,
    noRebateSurvivalViolationCount,
    rebateDependency: rebateAudit.dependencyLevel,
    churnRisk: churnRisk.churnRiskLevel,
    maxLossNet: Math.min(0, ...accepted.map((cycle) => cycle.hedgeCycleNetPnl)),
    verdict,
    warnings
  };
}

export function buildPhase34BorderlineAcceptedCycleProbeReport(input: {
  sourceReportPath?: string;
  report?: V43ReportShape;
  policies?: Phase34ProbePolicy[];
} = {}): Phase34BorderlineAcceptedCycleProbeReport {
  const sourceReportPath = input.sourceReportPath ?? "k线数据分析/dual_account_replays_v4_3/relative_value_v4_3_replay.json";
  const source = input.report ?? readSourceReport(sourceReportPath);
  const candidateCycles = source.candidateCycles ?? [];
  const acceptedPrimaryCycles = source.acceptedPrimaryCycles ?? [];
  const policies = input.policies ?? PHASE34_DEFAULT_PROBE_POLICIES;
  const probeResults = policies.map((policy) => evaluateProbePolicy(candidateCycles, policy));
  const firstLoss = probeResults.find((result) => result.profitFactorIntegrity.denominatorObserved);
  const lossWithoutNoRebateViolation = probeResults.find((result) => result.profitFactorIntegrity.denominatorObserved && result.noRebateSurvivalViolationCount === 0);
  const structuralFinding: Phase34BorderlineAcceptedCycleProbeReport["structuralFinding"] = candidateCycles.length === 0 ? "insufficient_candidate_pool"
    : lossWithoutNoRebateViolation ? "loss_denominator_observable_without_breaking_no_rebate_gate"
      : firstLoss ? "per_cycle_no_rebate_survival_blocks_loss_denominator"
        : "per_cycle_no_rebate_survival_blocks_loss_denominator";
  const warnings = [
    ...(firstLoss ? [] : ["no_probe_policy_observed_loss_denominator"]),
    ...(structuralFinding === "per_cycle_no_rebate_survival_blocks_loss_denominator" ? ["loss_denominator_requires_no_rebate_gate_violation_under_current_candidate_pool"] : []),
    "diagnostic_probe_not_promotable",
    "no_api_no_testnet_no_live"
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "34",
    sourceReportPath,
    candidateCount: candidateCycles.length,
    baselineAcceptedCount: acceptedPrimaryCycles.length,
    baselineLossDenominatorObserved: acceptedPrimaryCycles.some((cycle) => cycle.hedgeCycleNetPnl < 0),
    probePolicies: policies,
    probeResults,
    firstLossDenominatorPolicyId: firstLoss?.policyId ?? null,
    structuralFinding,
    verdict: "research_only",
    warnings,
    nextRequiredActions: [
      "do_not_relax_no_rebate_survival_gate_for_promotion",
      "use borderline probes only as diagnostics for loss-tail research",
      "build a new signal or exit that creates organic accepted losses without accepting no-rebate-negative cycles",
      "keep_api_testnet_live_and_orders_disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase34BorderlineAcceptedCycleProbeDossier(report: Phase34BorderlineAcceptedCycleProbeReport): string {
  return `# Phase 34 Borderline Accepted Cycle Probe

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 34 probes whether the accepted primary HedgeCycle set can obtain a real profit-factor loss denominator by sampling near the current acceptance boundary. This is diagnostic-only. It does not relax live, testnet, API, credential, or order restrictions.

## Baseline
- Candidate cycles: ${report.candidateCount}
- Baseline accepted cycles: ${report.baselineAcceptedCount}
- Baseline accepted loss denominator observed: ${String(report.baselineLossDenominatorObserved)}

## Probe Results
${report.probeResults.map((result) => `- ${result.policyId}: accepted=${result.acceptedCount}, losses=${result.losingCount}, pf=${result.profitFactorNet ?? "null"}, expectancy=${result.expectancyNet}, net=${result.netPnl}, netWithoutRebate=${result.netWithoutRebate}, noRebateViolations=${result.noRebateSurvivalViolationCount}, rebate=${result.rebateDependency}, churn=${result.churnRisk}, verdict=${result.verdict}`).join("\n")}

## Structural Finding
${report.structuralFinding}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase34BorderlineAcceptedCycleProbeArtifacts(report = buildPhase34BorderlineAcceptedCycleProbeReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase34BorderlineAcceptedCycleProbeReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase34_borderline_accepted_cycle_probe.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase34_borderline_accepted_cycle_probe.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase34_borderline_accepted_cycle_probe.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase34BorderlineAcceptedCycleProbeDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase34_borderline_accepted_cycle_probe", ...report }, null, 2)}\n`);
  return report;
}
