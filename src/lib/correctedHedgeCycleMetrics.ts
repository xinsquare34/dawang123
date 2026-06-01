import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditProfitFactorIntegrity, type ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";

export interface CorrectedHedgeCycleMetricsReport {
  generatedAt: string;
  sourcePath: string;
  cycleCount: number;
  correctedMetrics: ReturnType<typeof computeHedgeCycleMetrics>;
  profitFactorIntegrity: ProfitFactorIntegrityReport;
  accountingStatus: "verified" | "warning";
  warnings: string[];
  noLiveExecution: true;
}

export interface CorrectedRobustnessReport {
  generatedAt: string;
  sourceMetricsPath: string;
  totalScore: number;
  verdict: "research_only" | "observe_only" | "blocked";
  reasons: string[];
  noLiveExecution: true;
}

export interface CorrectedPromotionReport {
  generatedAt: string;
  sourceRobustnessPath: string;
  maxAllowedStage: "research_only" | "observe_only";
  testnetAllowed: false;
  liveAllowed: false;
  apiAllowed: false;
  reasons: string[];
  noLiveExecution: true;
}

export function buildCorrectedHedgeCycleMetricsReport(input: { cycles: HedgeCycle[]; sourcePath: string }): CorrectedHedgeCycleMetricsReport {
  const correctedMetrics = computeHedgeCycleMetrics(input.cycles);
  const profitFactorIntegrity = auditProfitFactorIntegrity({ cycles: input.cycles, scope: "hedge_cycle_primary" });
  const warnings = [
    ...profitFactorIntegrity.warnings,
    ...(profitFactorIntegrity.verdict !== "pass" ? ["profit_factor_capped_until_denominator_observed"] : [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    sourcePath: input.sourcePath,
    cycleCount: input.cycles.length,
    correctedMetrics,
    profitFactorIntegrity,
    accountingStatus: warnings.length > 0 ? "warning" : "verified",
    warnings,
    noLiveExecution: true
  };
}

export function buildCorrectedRobustnessReport(input: CorrectedHedgeCycleMetricsReport): CorrectedRobustnessReport {
  const expectancyScore = input.correctedMetrics.hedgeCycleExpectancyNet > 0 ? 35 : 0;
  const noRebateScore = input.correctedMetrics.hedgeCycleRebateDependencyPct <= 0.5 ? 20 : 5;
  const profitFactorScore = input.profitFactorIntegrity.verdict === "pass" && (input.profitFactorIntegrity.profitFactorNet ?? 0) >= 1 ? 30 : 0;
  const sampleScore = input.cycleCount >= 20 ? 15 : input.cycleCount >= 8 ? 8 : 0;
  const totalScore = expectancyScore + noRebateScore + profitFactorScore + sampleScore;
  const reasons = [
    ...(input.profitFactorIntegrity.denominatorObserved ? [] : ["profit_factor_loss_denominator_missing"]),
    ...(input.cycleCount < 20 ? ["sample_size_below_institutional_threshold"] : []),
    ...(input.correctedMetrics.hedgeCycleRebateDependencyPct > 0.5 ? ["rebate_dependency_above_cap"] : [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    sourceMetricsPath: "k线数据分析/indexes/corrected_hedge_cycle_metrics.json",
    totalScore,
    verdict: reasons.length === 0 && totalScore >= 80 ? "observe_only" : "research_only",
    reasons,
    noLiveExecution: true
  };
}

export function buildCorrectedPromotionReport(input: CorrectedRobustnessReport): CorrectedPromotionReport {
  return {
    generatedAt: new Date().toISOString(),
    sourceRobustnessPath: "k线数据分析/indexes/corrected_dual_account_robustness.json",
    maxAllowedStage: input.verdict === "observe_only" ? "observe_only" : "research_only",
    testnetAllowed: false,
    liveAllowed: false,
    apiAllowed: false,
    reasons: [
      ...input.reasons,
      "phase30a_is_accounting_integrity_only",
      "testnet_and_live_remain_forbidden"
    ],
    noLiveExecution: true
  };
}

export function loadCyclesForCorrection(path = "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json"): HedgeCycle[] {
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (Array.isArray(parsed)) return parsed as HedgeCycle[];
  return [];
}

export function writeCorrectedHedgeCycleMetricsReport(report: CorrectedHedgeCycleMetricsReport, outputPath = "k线数据分析/indexes/corrected_hedge_cycle_metrics.json"): CorrectedHedgeCycleMetricsReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function writeCorrectedRobustnessReport(report: CorrectedRobustnessReport, outputPath = "k线数据分析/indexes/corrected_dual_account_robustness.json"): CorrectedRobustnessReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function writeCorrectedPromotionReport(report: CorrectedPromotionReport, outputPath = "k线数据分析/indexes/corrected_dual_account_promotion.json"): CorrectedPromotionReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
