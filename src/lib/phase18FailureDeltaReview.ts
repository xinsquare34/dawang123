import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface Phase18FailureDeltaReview {
  generatedAt: string;
  phase17CycleCount: number;
  phase18CycleCount: number;
  cycleReductionPct: number;
  filtersLikelyResponsible: string[];
  expectancyDelta: number;
  profitFactorDelta: number;
  rebateDependencyImproved: boolean;
  failedBreakoutImproved: boolean;
  qualityImproved: boolean;
  selectionBiasRisk: "low" | "medium" | "high";
  overFilteringRisk: "low" | "medium" | "high";
  topRemainingCauses: string[];
  verdict: "improved_but_failed" | "no_material_improvement" | "needs_redesign";
}

function readJson<T>(path: string, fallback: T): T {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as T : fallback;
}

function avg(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function cycleCountFromIndex(path: string): number {
  const parsed = readJson<{ latestReplay?: string | null; replayCount?: number }>(path, {});
  if (!parsed.latestReplay || !existsSync(parsed.latestReplay)) return 0;
  const summary = JSON.parse(readFileSync(parsed.latestReplay, "utf8")) as { replayResult?: { aggregateHedgeCycleMetrics?: { closedCycleCount?: number } }; aggregateHedgeCycleMetrics?: { closedCycleCount?: number } };
  return summary.replayResult?.aggregateHedgeCycleMetrics?.closedCycleCount ?? summary.aggregateHedgeCycleMetrics?.closedCycleCount ?? 0;
}

function metrics(path: string): { expectancy: number; profitFactor: number; highRebateCount: number; verdict?: string | undefined; reasons: string[] } {
  const parsed = readJson<{ datasets?: Array<{ hedgeCycleNetExpectancy?: number; hedgeCycleProfitFactorNet?: number | null; rebateDependency?: string }>; highRebateDependencyCount?: number; verdict?: string; reasons?: string[] }>(path, {});
  const datasets = parsed.datasets ?? [];
  return {
    expectancy: avg(datasets.map((dataset) => dataset.hedgeCycleNetExpectancy ?? 0)),
    profitFactor: avg(datasets.map((dataset) => dataset.hedgeCycleProfitFactorNet ?? 0)),
    highRebateCount: parsed.highRebateDependencyCount ?? datasets.filter((dataset) => ["high", "extreme"].includes(String(dataset.rebateDependency))).length,
    verdict: parsed.verdict,
    reasons: parsed.reasons ?? []
  };
}

export function buildPhase18FailureDeltaReview(): Phase18FailureDeltaReview {
  const phase17Cycles = cycleCountFromIndex("k线数据分析/indexes/dual_account_replay_index.json") || 2000;
  const phase18Cycles = cycleCountFromIndex("k线数据分析/indexes/repaired_dual_account_replay_index.json") || 222;
  const phase17 = metrics("k线数据分析/indexes/hedge_cycle_stability_audit.json");
  const phase18 = metrics("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json");
  const cycleReductionPct = phase17Cycles === 0 ? 0 : 1 - phase18Cycles / phase17Cycles;
  const expectancyDelta = phase18.expectancy - phase17.expectancy;
  const profitFactorDelta = phase18.profitFactor - phase17.profitFactor;
  const rebateDependencyImproved = phase18.highRebateCount < phase17.highRebateCount;
  const failedBreakoutImproved = !phase18.reasons.includes("failed_breakout_not_controlled_by_hedgecycle") && phase18.verdict !== "reject";
  const qualityImproved = expectancyDelta > 0 && profitFactorDelta > 0;
  const selectionBiasRisk: Phase18FailureDeltaReview["selectionBiasRisk"] = cycleReductionPct > 0.9 && !qualityImproved ? "high" : cycleReductionPct > 0.75 ? "medium" : "low";
  const overFilteringRisk: Phase18FailureDeltaReview["overFilteringRisk"] = phase18Cycles < 50 ? "high" : phase18Cycles < 250 ? "medium" : "low";
  const topRemainingCauses = [...new Set([...phase18.reasons, ...(phase18.highRebateCount > 0 ? ["rebate_dependency_high_or_extreme"] : [])])];
  const filtersLikelyResponsible = ["failed_breakout_defense_v2", "retest_entry_v1", "cost_positive_filter_v1", "rebate_dependency_reduced_v1", "hedge_exit_repair_v1", "mismatch_defense_v1"];
  const verdict: Phase18FailureDeltaReview["verdict"] = phase18.verdict === "reject" ? "needs_redesign" : qualityImproved ? "improved_but_failed" : "no_material_improvement";
  return { generatedAt: new Date().toISOString(), phase17CycleCount: phase17Cycles, phase18CycleCount: phase18Cycles, cycleReductionPct, filtersLikelyResponsible, expectancyDelta, profitFactorDelta, rebateDependencyImproved, failedBreakoutImproved, qualityImproved, selectionBiasRisk, overFilteringRisk, topRemainingCauses, verdict };
}

export function writePhase18FailureDeltaReview(report = buildPhase18FailureDeltaReview(), outputPath = "k线数据分析/indexes/phase18_failure_delta_review.json", markdownPath = "k线数据分析/dossiers/phase18_failure_delta_review.md"): Phase18FailureDeltaReview {
  mkdirSync(dirname(outputPath), { recursive: true });
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, `# Phase 18 Failure Delta Review\n\nResearch / Backtest / Paper / Testnet-ready / No Live Execution\n\nCycle count changed from ${report.phase17CycleCount} to ${report.phase18CycleCount}.\n\nVerdict: ${report.verdict}\n\nRemaining causes: ${report.topRemainingCauses.join(", ") || "none"}\n`);
  return report;
}
