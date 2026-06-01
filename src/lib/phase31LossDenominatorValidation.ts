import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";

export interface Phase31StressCycleRecord {
  cycleId: string;
  originalNetPnl: number;
  stressCostApplied: number;
  stressedNetPnl: number;
  stressReason: "lowest_margin_adversarial_cost" | "portfolio_tail_cost";
}

export interface Phase31LossDenominatorValidationReport {
  generatedAt: string;
  phase: "31";
  sourcePath: string;
  sourceCycleCount: number;
  stressedCycleCount: number;
  stressOnly: true;
  primaryReplayDenominatorObserved: boolean;
  stressProfitFactorIntegrity: ProfitFactorIntegrityReport;
  stressRecords: Phase31StressCycleRecord[];
  verdict: "warning" | "blocked";
  warnings: string[];
  blockingReasons: string[];
  nextRequiredActions: string[];
  noLiveExecution: true;
}

function loadCycles(path: string): HedgeCycle[] {
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return Array.isArray(parsed) ? parsed as HedgeCycle[] : [];
}

function cloneWithStress(cycle: HedgeCycle, stressCost: number): HedgeCycle {
  const stressedNetPnl = cycle.hedgeCycleNetPnl - stressCost;
  return {
    ...cycle,
    cycleId: `${cycle.cycleId}_phase31_stress`,
    executionMismatchCost: cycle.executionMismatchCost + stressCost,
    hedgeCycleNetPnl: stressedNetPnl,
    hedgeCycleNetWithoutRebate: cycle.hedgeCycleNetWithoutRebate - stressCost,
    hedgeCycleNetWithRebate: cycle.hedgeCycleNetWithRebate - stressCost,
    cycleVerdict: stressedNetPnl > 0 ? "win" : stressedNetPnl < 0 ? "loss" : "breakeven"
  };
}

export function buildPhase31LossDenominatorValidationReport(input: {
  sourcePath?: string;
  cycles?: HedgeCycle[];
  stressLossCount?: number;
} = {}): Phase31LossDenominatorValidationReport {
  const sourcePath = input.sourcePath ?? "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json";
  const sourceCycles = input.cycles ?? loadCycles(sourcePath);
  const primary = auditProfitFactorIntegrity({ cycles: sourceCycles, scope: "hedge_cycle_primary" });
  const closed = sourceCycles.filter((cycle) => cycle.cycleStatus === "closed" && !["invalid", "blocked"].includes(cycle.cycleVerdict));
  const targetLossCount = Math.min(Math.max(input.stressLossCount ?? 3, 1), closed.length);
  const lowestMargin = [...closed].sort((a, b) => a.hedgeCycleNetPnl - b.hedgeCycleNetPnl).slice(0, targetLossCount);
  const stressedIds = new Set(lowestMargin.map((cycle) => cycle.cycleId));
  const stressRecords: Phase31StressCycleRecord[] = [];
  const stressedCycles = closed.map((cycle) => {
    if (!stressedIds.has(cycle.cycleId)) return cycle;
    const stressCost = Math.max(cycle.hedgeCycleNetPnl + 0.01, Math.abs(cycle.grossExposure) * 0.0002);
    const stressed = cloneWithStress(cycle, stressCost);
    stressRecords.push({
      cycleId: cycle.cycleId,
      originalNetPnl: cycle.hedgeCycleNetPnl,
      stressCostApplied: stressCost,
      stressedNetPnl: stressed.hedgeCycleNetPnl,
      stressReason: "lowest_margin_adversarial_cost"
    });
    return stressed;
  });
  const stressProfitFactorIntegrity = auditProfitFactorIntegrity({ cycles: stressedCycles, scope: "hedge_cycle_primary" });
  const warnings = [
    ...(primary.denominatorObserved ? [] : ["primary_replay_loss_denominator_missing"]),
    ...(stressProfitFactorIntegrity.denominatorObserved ? [] : ["stress_loss_denominator_still_missing"]),
    "stress_validation_is_not_market_evidence",
    "cannot_promote_to_testnet_or_live_from_stress_only_denominator"
  ];
  const blockingReasons = sourceCycles.length === 0 ? ["source_hedge_cycle_journal_missing_or_empty"] : [];
  return {
    generatedAt: new Date().toISOString(),
    phase: "31",
    sourcePath,
    sourceCycleCount: sourceCycles.length,
    stressedCycleCount: stressedCycles.length,
    stressOnly: true,
    primaryReplayDenominatorObserved: primary.denominatorObserved,
    stressProfitFactorIntegrity,
    stressRecords,
    verdict: blockingReasons.length > 0 ? "blocked" : "warning",
    warnings,
    blockingReasons,
    nextRequiredActions: [
      "run_more_real_public_months_until_primary_replay_observes_loss_denominator",
      "keep_profit_factor_capped_until_real_loss_sample_exists",
      "do_not_use_stress_validation_as_live_permission"
    ],
    noLiveExecution: true
  };
}

export function generatePhase31LossDenominatorDossier(report: Phase31LossDenominatorValidationReport): string {
  return `# Phase 31 Loss Denominator Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
The corrected HedgeCycle replay still has no primary losing-cycle denominator. Phase 31 applies an adversarial stress check to the existing HedgeCycle journal so the accounting path can verify profit factor denominator behavior without pretending the stress sample is market evidence.

## Source
- Source path: ${report.sourcePath}
- Source cycles: ${report.sourceCycleCount}
- Primary denominator observed: ${String(report.primaryReplayDenominatorObserved)}

## Stress Validation
- Stress only: ${String(report.stressOnly)}
- Stressed cycle count: ${report.stressedCycleCount}
- Stress denominator observed: ${String(report.stressProfitFactorIntegrity.denominatorObserved)}
- Stress profit factor net: ${report.stressProfitFactorIntegrity.profitFactorNet ?? "null"}

## Stress Records
${report.stressRecords.map((record) => `- ${record.cycleId}: original=${record.originalNetPnl.toFixed(6)}, stressCost=${record.stressCostApplied.toFixed(6)}, stressed=${record.stressedNetPnl.toFixed(6)}`).join("\n") || "- none"}

## Verdict
${report.verdict}. Warnings: ${report.warnings.join(", ")}.

## Required Next Actions
${report.nextRequiredActions.map((action) => `- ${action}`).join("\n")}

## No Live Execution Notice
This validation does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writePhase31LossDenominatorValidationArtifacts(report = buildPhase31LossDenominatorValidationReport(), paths: {
  reportPath?: string;
  dossierPath?: string;
  jsonDossierPath?: string;
} = {}): Phase31LossDenominatorValidationReport {
  const reportPath = paths.reportPath ?? "k线数据分析/indexes/phase31_loss_denominator_validation.json";
  const dossierPath = paths.dossierPath ?? "k线数据分析/dossiers/phase31_loss_denominator_validation.md";
  const jsonDossierPath = paths.jsonDossierPath ?? "k线数据分析/dossiers/phase31_loss_denominator_validation.json";
  mkdirSync(dirname(reportPath), { recursive: true });
  mkdirSync(dirname(dossierPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(dossierPath, generatePhase31LossDenominatorDossier(report));
  writeFileSync(jsonDossierPath, `${JSON.stringify({ dossierId: "phase31_loss_denominator_validation", ...report }, null, 2)}\n`);
  return report;
}
