import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";

export interface Phase33ReasonBreakdown {
  reason: string;
  cycleCount: number;
  losingCycleCount: number;
  netPnl: number;
  netWithoutRebate: number;
}

export interface Phase33MonthBreakdown {
  month: string;
  candidateCount: number;
  acceptedCount: number;
  candidateLosingCount: number;
  candidateNetPnl: number;
  acceptedNetPnl: number;
}

export interface Phase33CandidateLossDenominatorDiagnosticReport {
  generatedAt: string;
  phase: "33";
  sourceReportPath: string;
  candidateCount: number;
  acceptedCount: number;
  rejectedCount: number;
  candidateLossCount: number;
  acceptedLossCount: number;
  candidateMetrics: ReturnType<typeof computeHedgeCycleMetrics>;
  acceptedMetrics: ReturnType<typeof computeHedgeCycleMetrics>;
  candidateProfitFactorIntegrity: ProfitFactorIntegrityReport;
  acceptedProfitFactorIntegrity: ProfitFactorIntegrityReport;
  rejectedLossReasonBreakdown: Phase33ReasonBreakdown[];
  monthBreakdown: Phase33MonthBreakdown[];
  gateInterpretation:
    | "gate_blocks_unprofitable_candidate_pool"
    | "gate_overfilters_without_loss_denominator"
    | "insufficient_candidate_evidence";
  verdict: "research_only";
  warnings: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

interface V43ReviewShape {
  cycleId?: string;
  accepted?: boolean;
  reasons?: string[];
}

interface V43ReportShape {
  candidateCycles?: HedgeCycle[];
  acceptedPrimaryCycles?: HedgeCycle[];
  cycleReviews?: V43ReviewShape[];
}

function normalizeTimestamp(timestamp: number): number {
  return timestamp > 10_000_000_000_000 ? Math.floor(timestamp / 1000) : timestamp;
}

function monthFromTimestamp(timestamp: number): string {
  return new Date(normalizeTimestamp(timestamp)).toISOString().slice(0, 7);
}

function readV43Report(path: string): V43ReportShape {
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf8")) as V43ReportShape;
}

function reviewByCycleId(reviews: V43ReviewShape[]): Map<string, V43ReviewShape> {
  return new Map(reviews.flatMap((review) => review.cycleId ? [[review.cycleId, review] as const] : []));
}

function buildReasonBreakdown(cycles: HedgeCycle[], reviews: V43ReviewShape[]): Phase33ReasonBreakdown[] {
  const byReview = reviewByCycleId(reviews);
  const byReason = new Map<string, HedgeCycle[]>();
  for (const cycle of cycles) {
    const reasons = byReview.get(cycle.cycleId)?.reasons ?? ["unclassified_rejection"];
    for (const reason of reasons.length > 0 ? reasons : ["unclassified_rejection"]) {
      const bucket = byReason.get(reason) ?? [];
      bucket.push(cycle);
      byReason.set(reason, bucket);
    }
  }
  return [...byReason.entries()].map(([reason, bucket]) => ({
    reason,
    cycleCount: bucket.length,
    losingCycleCount: bucket.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    netPnl: bucket.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    netWithoutRebate: bucket.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0)
  })).sort((left, right) => right.losingCycleCount - left.losingCycleCount || left.netPnl - right.netPnl);
}

function buildMonthBreakdown(candidates: HedgeCycle[], accepted: HedgeCycle[]): Phase33MonthBreakdown[] {
  const months = [...new Set([...candidates, ...accepted].map((cycle) => monthFromTimestamp(cycle.openTime)))].sort();
  return months.map((month) => {
    const monthCandidates = candidates.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    const monthAccepted = accepted.filter((cycle) => monthFromTimestamp(cycle.openTime) === month);
    return {
      month,
      candidateCount: monthCandidates.length,
      acceptedCount: monthAccepted.length,
      candidateLosingCount: monthCandidates.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
      candidateNetPnl: monthCandidates.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
      acceptedNetPnl: monthAccepted.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0)
    };
  });
}

export function buildPhase33CandidateLossDenominatorDiagnosticReport(input: {
  sourceReportPath?: string;
  report?: V43ReportShape;
} = {}): Phase33CandidateLossDenominatorDiagnosticReport {
  const sourceReportPath = input.sourceReportPath ?? "k线数据分析/dual_account_replays_v4_3/relative_value_v4_3_replay.json";
  const report = input.report ?? readV43Report(sourceReportPath);
  const candidates = report.candidateCycles ?? [];
  const accepted = report.acceptedPrimaryCycles ?? [];
  const reviews = report.cycleReviews ?? [];
  const acceptedIds = new Set(accepted.map((cycle) => cycle.cycleId));
  const rejected = candidates.filter((cycle) => !acceptedIds.has(cycle.cycleId));
  const candidateMetrics = computeHedgeCycleMetrics(candidates);
  const acceptedMetrics = computeHedgeCycleMetrics(accepted);
  const candidateProfitFactorIntegrity = auditProfitFactorIntegrity({ cycles: candidates, scope: "hedge_cycle_primary" });
  const acceptedProfitFactorIntegrity = auditProfitFactorIntegrity({ cycles: accepted, scope: "hedge_cycle_primary" });
  const candidatePoolUnprofitable = candidateMetrics.hedgeCycleExpectancyNet < 0 || (candidateMetrics.hedgeCycleProfitFactorNet ?? 0) < 1;
  const gateInterpretation: Phase33CandidateLossDenominatorDiagnosticReport["gateInterpretation"] = candidates.length === 0 ? "insufficient_candidate_evidence"
    : candidatePoolUnprofitable && acceptedProfitFactorIntegrity.denominatorObserved !== true ? "gate_blocks_unprofitable_candidate_pool"
      : "gate_overfilters_without_loss_denominator";
  const warnings = [
    ...(candidateProfitFactorIntegrity.denominatorObserved ? [] : ["candidate_loss_denominator_missing"]),
    ...(acceptedProfitFactorIntegrity.denominatorObserved ? [] : ["accepted_primary_loss_denominator_missing"]),
    ...(gateInterpretation === "gate_blocks_unprofitable_candidate_pool" ? ["accepted_gate_effective_but_primary_profit_factor_unproven"] : []),
    "diagnostic_candidate_pool_is_not_tradeable",
    "no_api_no_testnet_no_live"
  ];
  return {
    generatedAt: new Date().toISOString(),
    phase: "33",
    sourceReportPath,
    candidateCount: candidates.length,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    candidateLossCount: candidates.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    acceptedLossCount: accepted.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
    candidateMetrics,
    acceptedMetrics,
    candidateProfitFactorIntegrity,
    acceptedProfitFactorIntegrity,
    rejectedLossReasonBreakdown: buildReasonBreakdown(rejected, reviews),
    monthBreakdown: buildMonthBreakdown(candidates, accepted),
    gateInterpretation,
    verdict: "research_only",
    warnings,
    nextRequiredActions: [
      "keep_current_no_rebate_churn_and_fee_gates_as_protective_controls",
      "do_not_promote_accepted_primary_until_real_accepted_losses_are_observed",
      "design_next_replay_to_sample_borderline_accepted_cycles_without_relaxing_live_safety",
      "keep_api_testnet_live_and_orders_disabled"
    ],
    noLiveExecution: true
  };
}

export function generatePhase33CandidateLossDenominatorDossier(report: Phase33CandidateLossDenominatorDiagnosticReport): string {
  return `# Phase 33 Candidate Loss Denominator Diagnostic

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
The accepted primary HedgeCycle set still has no losing-cycle denominator. Phase 33 inspects the full candidate pool from the same real public Kline replay. This separates a protective gate from a strategy proof: the candidate pool contains real losing HedgeCycles, while the accepted primary set remains profit-factor capped.

## Candidate Pool
- Candidate cycles: ${report.candidateCount}
- Candidate losses: ${report.candidateLossCount}
- Candidate profit factor net: ${report.candidateMetrics.hedgeCycleProfitFactorNet ?? "null"}
- Candidate expectancy net: ${report.candidateMetrics.hedgeCycleExpectancyNet}
- Candidate denominator observed: ${String(report.candidateProfitFactorIntegrity.denominatorObserved)}

## Accepted Primary Set
- Accepted cycles: ${report.acceptedCount}
- Accepted losses: ${report.acceptedLossCount}
- Accepted profit factor net: ${report.acceptedMetrics.hedgeCycleProfitFactorNet ?? "null"}
- Accepted expectancy net: ${report.acceptedMetrics.hedgeCycleExpectancyNet}
- Accepted denominator observed: ${String(report.acceptedProfitFactorIntegrity.denominatorObserved)}

## Rejected Loss Reasons
${report.rejectedLossReasonBreakdown.map((row) => `- ${row.reason}: cycles=${row.cycleCount}, losses=${row.losingCycleCount}, net=${row.netPnl}, netWithoutRebate=${row.netWithoutRebate}`).join("\n") || "- none"}

## Month Breakdown
${report.monthBreakdown.map((row) => `- ${row.month}: candidates=${row.candidateCount}, candidateLosses=${row.candidateLosingCount}, accepted=${row.acceptedCount}, candidateNet=${row.candidateNetPnl}, acceptedNet=${row.acceptedNetPnl}`).join("\n") || "- none"}

## Interpretation
${report.gateInterpretation}. The full candidate pool is diagnostic-only and cannot be treated as a tradeable strategy.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase33CandidateLossDenominatorDiagnosticArtifacts(report = buildPhase33CandidateLossDenominatorDiagnosticReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase33CandidateLossDenominatorDiagnosticReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase33_candidate_loss_denominator_diagnostic.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase33_candidate_loss_denominator_diagnostic.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase33_candidate_loss_denominator_diagnostic.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase33CandidateLossDenominatorDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase33_candidate_loss_denominator_diagnostic", ...report }, null, 2)}\n`);
  return report;
}
