import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";

export interface RepairedHedgeCandidateScore {
  hedgeCycleNetExpectancyImprovement: number;
  profitFactorNetImprovement: number;
  rebateDependencyReduction: number;
  failedBreakoutLossReduction: number;
  mismatchRiskReduction: number;
  exposureRiskReduction: number;
  combinedDrawdownChange: number;
  totalScore: number;
}

export interface RepairedHedgeCandidateRankingReport {
  generatedAt: string;
  candidateId: string;
  primaryMetric: "hedge_cycle";
  score: RepairedHedgeCandidateScore;
  verdict: "reject" | "research_only" | "observe_only" | "expanded_paper_replay_candidate";
  warnings: string[];
  downgradeReasons: string[];
}

function avgExpectancy(report: HedgeCycleStabilityAuditReport): number {
  return report.datasets.length === 0 ? 0 : report.datasets.reduce((sum, dataset) => sum + dataset.hedgeCycleNetExpectancy, 0) / report.datasets.length;
}

function avgProfitFactor(report: HedgeCycleStabilityAuditReport): number {
  return report.datasets.length === 0 ? 0 : report.datasets.reduce((sum, dataset) => sum + (dataset.hedgeCycleProfitFactorNet ?? 0), 0) / report.datasets.length;
}

export function rankRepairedHedgeCandidate(input: {
  phase17: HedgeCycleStabilityAuditReport;
  repaired: HedgeCycleStabilityAuditReport;
  candidateId?: string;
}): RepairedHedgeCandidateRankingReport {
  const hedgeCycleNetExpectancyImprovement = avgExpectancy(input.repaired) - avgExpectancy(input.phase17);
  const profitFactorNetImprovement = avgProfitFactor(input.repaired) - avgProfitFactor(input.phase17);
  const rebateDependencyReduction = input.phase17.highRebateDependencyCount - input.repaired.highRebateDependencyCount;
  const failedBreakoutLossReduction = input.phase17.verdict === "reject" && input.repaired.verdict !== "reject" ? 25 : 0;
  const mismatchRiskReduction = input.phase17.highMismatchRiskCount - input.repaired.highMismatchRiskCount;
  const exposureRiskReduction = input.phase17.datasets.filter((dataset) => dataset.exposureVerdict === "blocked").length - input.repaired.datasets.filter((dataset) => dataset.exposureVerdict === "blocked").length;
  const combinedDrawdownChange = Math.max(0, Math.max(...input.phase17.datasets.map((dataset) => dataset.combinedDrawdown), 0) - Math.max(...input.repaired.datasets.map((dataset) => dataset.combinedDrawdown), 0));
  const totalScore = Math.max(0, Math.min(100, Math.round(
    Math.max(0, hedgeCycleNetExpectancyImprovement) * 2
    + Math.max(0, profitFactorNetImprovement) * 20
    + Math.max(0, rebateDependencyReduction) * 12
    + failedBreakoutLossReduction
    + Math.max(0, mismatchRiskReduction) * 10
    + Math.max(0, exposureRiskReduction) * 8
    + Math.min(20, combinedDrawdownChange / 100)
  )));
  const downgradeReasons = [
    ...(input.repaired.highRebateDependencyCount > 0 ? ["rebate_dependency_still_present"] : []),
    ...(input.repaired.negativeExpectancyCount > input.repaired.datasetCount / 2 ? ["expectancy_still_negative_majority"] : []),
    ...(input.repaired.lowProfitFactorCount > input.repaired.datasetCount / 2 ? ["profit_factor_still_below_one_majority"] : [])
  ];
  const verdict: RepairedHedgeCandidateRankingReport["verdict"] =
    downgradeReasons.includes("expectancy_still_negative_majority") ? "research_only"
      : downgradeReasons.length > 0 ? "observe_only"
        : totalScore >= 70 ? "expanded_paper_replay_candidate"
          : "research_only";
  return {
    generatedAt: new Date().toISOString(),
    candidateId: input.candidateId ?? "combined_repair_v1",
    primaryMetric: "hedge_cycle",
    score: { hedgeCycleNetExpectancyImprovement, profitFactorNetImprovement, rebateDependencyReduction, failedBreakoutLossReduction, mismatchRiskReduction, exposureRiskReduction, combinedDrawdownChange, totalScore },
    verdict,
    warnings: ["ranking_is_research_only_not_advice"],
    downgradeReasons
  };
}

export function writeRepairedHedgeCandidateRanking(report: RepairedHedgeCandidateRankingReport, outputPath = "k线数据分析/indexes/repaired_hedge_candidate_ranking.json"): RepairedHedgeCandidateRankingReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
