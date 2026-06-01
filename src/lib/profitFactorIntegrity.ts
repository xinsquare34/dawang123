import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";

export type ProfitFactorIntegrityStatus =
  | "pass"
  | "insufficient_data"
  | "insufficient_loss_sample"
  | "insufficient_positive_sample"
  | "invalid_primary_scope";

export interface ProfitFactorIntegrityReport {
  generatedAt: string;
  scope: "hedge_cycle_primary" | "single_leg_diagnostic" | "unknown";
  cycleCount: number;
  winningCycleCount: number;
  losingCycleCount: number;
  breakevenCycleCount: number;
  positiveNetPnlSum: number;
  negativeNetPnlSumAbs: number;
  profitFactorNet: number | null;
  denominatorObserved: boolean;
  numeratorObserved: boolean;
  status: ProfitFactorIntegrityStatus;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
  blockingReasons: string[];
  noLiveExecution: true;
}

function closedPrimaryCycles(cycles: HedgeCycle[]): HedgeCycle[] {
  return cycles.filter((cycle) => cycle.cycleStatus === "closed" && !["invalid", "blocked"].includes(cycle.cycleVerdict));
}

export function auditProfitFactorIntegrity(input: {
  cycles: HedgeCycle[];
  scope?: ProfitFactorIntegrityReport["scope"];
}): ProfitFactorIntegrityReport {
  const scope = input.scope ?? "hedge_cycle_primary";
  const closed = closedPrimaryCycles(input.cycles);
  const wins = closed.filter((cycle) => cycle.hedgeCycleNetPnl > 0);
  const losses = closed.filter((cycle) => cycle.hedgeCycleNetPnl < 0);
  const breakeven = closed.filter((cycle) => cycle.hedgeCycleNetPnl === 0);
  const positiveNetPnlSum = wins.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
  const negativeNetPnlSumAbs = Math.abs(losses.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0));
  const denominatorObserved = negativeNetPnlSumAbs > 0;
  const numeratorObserved = positiveNetPnlSum > 0;
  const profitFactorNet = denominatorObserved ? positiveNetPnlSum / negativeNetPnlSumAbs : null;
  const status: ProfitFactorIntegrityStatus = scope !== "hedge_cycle_primary" ? "invalid_primary_scope"
    : closed.length === 0 ? "insufficient_data"
      : !denominatorObserved && numeratorObserved ? "insufficient_loss_sample"
        : denominatorObserved && !numeratorObserved ? "insufficient_positive_sample"
          : "pass";
  const warnings = [
    ...(closed.length === 0 ? ["no_closed_hedge_cycles"] : []),
    ...(!denominatorObserved && numeratorObserved ? ["profit_factor_loss_denominator_missing"] : []),
    ...(denominatorObserved && !numeratorObserved ? ["profit_factor_positive_numerator_missing"] : [])
  ];
  const blockingReasons = [
    ...(scope !== "hedge_cycle_primary" ? ["profit_factor_scope_not_hedge_cycle_primary"] : [])
  ];
  const verdict: ProfitFactorIntegrityReport["verdict"] = blockingReasons.length > 0 ? "blocked"
    : status === "pass" ? "pass"
      : "warning";
  return {
    generatedAt: new Date().toISOString(),
    scope,
    cycleCount: closed.length,
    winningCycleCount: wins.length,
    losingCycleCount: losses.length,
    breakevenCycleCount: breakeven.length,
    positiveNetPnlSum,
    negativeNetPnlSumAbs,
    profitFactorNet,
    denominatorObserved,
    numeratorObserved,
    status,
    verdict,
    warnings,
    blockingReasons,
    noLiveExecution: true
  };
}

export function loadHedgeCyclesFromJson(path: string): HedgeCycle[] {
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (Array.isArray(parsed)) return parsed as HedgeCycle[];
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { acceptedPrimaryCycles?: unknown[] }).acceptedPrimaryCycles)) {
    return (parsed as { acceptedPrimaryCycles: HedgeCycle[] }).acceptedPrimaryCycles;
  }
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { hedgeCycleJournal?: unknown[] }).hedgeCycleJournal)) {
    return (parsed as { hedgeCycleJournal: HedgeCycle[] }).hedgeCycleJournal;
  }
  return [];
}

export function writeProfitFactorIntegrityReport(report: ProfitFactorIntegrityReport, outputPath = "k线数据分析/indexes/profit_factor_integrity_audit.json"): ProfitFactorIntegrityReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
