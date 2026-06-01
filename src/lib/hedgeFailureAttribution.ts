import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { HedgeCycle } from "./hedgeCycle.ts";

export interface FailureAttributionReport {
  generatedAt: string;
  totalFailedCycles: number;
  negativeExpectancyContributors: Array<{ dataset: string; symbol: string; timeframe: string; expectancyNet: number; failedCycleCount: number; lossContribution: number }>;
  profitFactorBreakdown: { belowOneCount: number; aboveOneCount: number; missingDenominatorCount: number };
  failedBreakoutLossContribution: number;
  rebateDependencyContribution: { highDependencyCycles: number; noRebateNegativeCycles: number; totalRebate: number; likelySource: string };
  mismatchLossContribution: number;
  exposureBreachContribution: number;
  exitReasonLossDistribution: Record<string, number>;
  datasetFailureBreakdown: Array<{ dataset: string; failedCycles: number; netPnl: number; noRebateNetPnl: number; rebateDependencyPct: number }>;
  topRepairTargets: string[];
  verdict: "repair_required" | "monitor" | "insufficient_data";
}

interface ReplaySummaryShape {
  replayId?: string;
  symbol?: string;
  timeframe?: string;
  replayResult?: {
    hedgeCycleJournal?: HedgeCycle[];
    hedgeCycleMetrics?: { hedgeCycleExpectancyNet?: number; hedgeCycleProfitFactorNet?: number | null };
    dualAccountRebateAudit?: { dependencyLevel?: string; totalRebate?: number };
  };
}

function replaySummaryFiles(root: string): string[] {
  const dir = join(root, "replay_summaries");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => join(dir, file));
}

function isFailedBreakout(cycle: HedgeCycle): boolean {
  return /failed_breakout|breakout|dual_replay_step/i.test(`${cycle.hedgeIntentId} ${cycle.longLeg?.exitReason ?? ""} ${cycle.shortLeg?.exitReason ?? ""}`);
}

export function buildHedgeFailureAttribution(root = "k线数据分析/dual_account_replays"): FailureAttributionReport {
  const summaries = replaySummaryFiles(root).map((path) => JSON.parse(readFileSync(path, "utf8")) as ReplaySummaryShape);
  const allCycles = summaries.flatMap((summary) => summary.replayResult?.hedgeCycleJournal ?? []);
  const failedCycles = allCycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0);
  const negativeExpectancyContributors = summaries
    .map((summary) => {
      const cycles = summary.replayResult?.hedgeCycleJournal ?? [];
      const failed = cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0);
      return {
        dataset: summary.replayId ?? "unknown",
        symbol: summary.symbol ?? "UNKNOWN",
        timeframe: summary.timeframe ?? "unknown",
        expectancyNet: summary.replayResult?.hedgeCycleMetrics?.hedgeCycleExpectancyNet ?? 0,
        failedCycleCount: failed.length,
        lossContribution: Math.abs(failed.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0))
      };
    })
    .sort((a, b) => b.lossContribution - a.lossContribution);
  const profitFactors = summaries.map((summary) => summary.replayResult?.hedgeCycleMetrics?.hedgeCycleProfitFactorNet ?? null);
  const exitReasonLossDistribution: Record<string, number> = {};
  for (const cycle of failedCycles) {
    const reason = cycle.longLeg?.exitReason ?? cycle.shortLeg?.exitReason ?? "unknown";
    exitReasonLossDistribution[reason] = (exitReasonLossDistribution[reason] ?? 0) + Math.abs(cycle.hedgeCycleNetPnl);
  }
  const failedBreakoutLossContribution = failedCycles.filter(isFailedBreakout).reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleNetPnl), 0);
  const highDependencyCycles = allCycles.filter((cycle) => cycle.rebateDependencyPct > 0.5).length;
  const noRebateNegativeCycles = allCycles.filter((cycle) => cycle.hedgeCycleNetWithoutRebate < 0).length;
  const totalRebate = allCycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0);
  const exposureBreachContribution = failedCycles.filter((cycle) => cycle.netExposurePct > 0.2).reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleNetPnl), 0);
  const datasetFailureBreakdown = summaries.map((summary) => {
    const cycles = summary.replayResult?.hedgeCycleJournal ?? [];
    const netPnl = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0);
    const noRebateNetPnl = cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetWithoutRebate, 0);
    const totalNetAbs = cycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleNetPnl), 0);
    return {
      dataset: summary.replayId ?? "unknown",
      failedCycles: cycles.filter((cycle) => cycle.hedgeCycleNetPnl < 0).length,
      netPnl,
      noRebateNetPnl,
      rebateDependencyPct: totalNetAbs === 0 ? 0 : cycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0) / totalNetAbs
    };
  });
  const topRepairTargets = [
    ...(negativeExpectancyContributors.some((item) => item.expectancyNet < 0) ? ["cost_positive_entry_filter"] : []),
    ...(failedBreakoutLossContribution > 0 ? ["failed_breakout_hedge_defense_v2"] : []),
    ...(highDependencyCycles > allCycles.length * 0.25 ? ["rebate_dependency_reducer"] : []),
    ...(exposureBreachContribution > 0 ? ["hedge_ratio_rebalance_logic"] : []),
    ...(Object.keys(exitReasonLossDistribution).length > 0 ? ["hedge_cycle_exit_repair"] : [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    totalFailedCycles: failedCycles.length,
    negativeExpectancyContributors,
    profitFactorBreakdown: {
      belowOneCount: profitFactors.filter((value) => (value ?? 0) < 1).length,
      aboveOneCount: profitFactors.filter((value) => (value ?? 0) >= 1).length,
      missingDenominatorCount: profitFactors.filter((value) => value === null).length
    },
    failedBreakoutLossContribution,
    rebateDependencyContribution: {
      highDependencyCycles,
      noRebateNegativeCycles,
      totalRebate,
      likelySource: noRebateNegativeCycles > allCycles.length / 2 ? "low_net_edge_and_high_turnover" : "localized_cost_drag"
    },
    mismatchLossContribution: 0,
    exposureBreachContribution,
    exitReasonLossDistribution,
    datasetFailureBreakdown,
    topRepairTargets,
    verdict: allCycles.length === 0 ? "insufficient_data" : topRepairTargets.length > 0 ? "repair_required" : "monitor"
  };
}

export function writeHedgeFailureAttribution(report = buildHedgeFailureAttribution(), outputPath = "k线数据分析/indexes/hedge_failure_attribution.json", markdownPath = "k线数据分析/dossiers/hedge_failure_attribution.md"): FailureAttributionReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, `# Hedge Failure Attribution\n\nResearch / Backtest / Paper / Testnet-ready / No Live Execution\n\nVerdict: ${report.verdict}\n\nFailed cycles: ${report.totalFailedCycles}\n\nTop repair targets: ${report.topRepairTargets.join(", ") || "none"}\n`);
  return report;
}
