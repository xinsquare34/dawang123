import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface HedgeCycleStabilityDatasetResult {
  replayId: string;
  symbol: string;
  timeframe: string;
  hedgeCycleNetExpectancy: number;
  hedgeCycleProfitFactorNet: number | null;
  combinedDrawdown: number;
  rebateDependency: string;
  legMismatchRisk: "low" | "medium" | "high";
  exposureVerdict: string;
}

export interface HedgeCycleStabilityAuditReport {
  generatedAt: string;
  datasetCount: number;
  negativeExpectancyCount: number;
  lowProfitFactorCount: number;
  highRebateDependencyCount: number;
  highMismatchRiskCount: number;
  stabilityScore: number;
  verdict: "pass" | "warning" | "reject" | "needs_more_data";
  reasons: string[];
  datasets: HedgeCycleStabilityDatasetResult[];
}

function summaryFiles(root: string): string[] {
  const dir = join(root, "replay_summaries");
  return existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => join(dir, file)) : [];
}

export function buildHedgeCycleStabilityAudit(root = "k线数据分析/dual_account_replays"): HedgeCycleStabilityAuditReport {
  const datasets = summaryFiles(root).map((path) => {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as {
      replayId: string; symbol: string; timeframe: string;
      replayResult: { combinedDrawdown?: number; hedgeCycleMetrics?: { hedgeCycleExpectancyNet?: number; hedgeCycleProfitFactorNet?: number | null }; dualAccountRebateAudit?: { dependencyLevel?: string } };
      mismatchArtifact?: { verdict?: string };
      exposureArtifact?: { verdict?: string };
    };
    return {
      replayId: parsed.replayId,
      symbol: parsed.symbol,
      timeframe: parsed.timeframe,
      hedgeCycleNetExpectancy: parsed.replayResult.hedgeCycleMetrics?.hedgeCycleExpectancyNet ?? 0,
      hedgeCycleProfitFactorNet: parsed.replayResult.hedgeCycleMetrics?.hedgeCycleProfitFactorNet ?? null,
      combinedDrawdown: parsed.replayResult.combinedDrawdown ?? 0,
      rebateDependency: parsed.replayResult.dualAccountRebateAudit?.dependencyLevel ?? "unknown",
      legMismatchRisk: parsed.mismatchArtifact?.verdict === "blocked" ? "high" : parsed.mismatchArtifact?.verdict === "warning" ? "medium" : "low",
      exposureVerdict: parsed.exposureArtifact?.verdict ?? "unknown"
    } satisfies HedgeCycleStabilityDatasetResult;
  });
  const negativeExpectancyCount = datasets.filter((dataset) => dataset.hedgeCycleNetExpectancy < 0).length;
  const lowProfitFactorCount = datasets.filter((dataset) => (dataset.hedgeCycleProfitFactorNet ?? 0) < 1).length;
  const highRebateDependencyCount = datasets.filter((dataset) => ["high", "extreme"].includes(dataset.rebateDependency)).length;
  const highMismatchRiskCount = datasets.filter((dataset) => dataset.legMismatchRisk === "high").length;
  const stabilityScore = Math.max(0, 100 - negativeExpectancyCount * 20 - lowProfitFactorCount * 15 - highRebateDependencyCount * 20 - highMismatchRiskCount * 25);
  const reasons = [
    ...(datasets.length < 2 ? ["not_enough_datasets"] : []),
    ...(negativeExpectancyCount > datasets.length / 2 ? ["more_than_half_negative_hedge_cycle_expectancy"] : []),
    ...(lowProfitFactorCount > datasets.length / 2 ? ["profit_factor_net_below_one_majority"] : []),
    ...(highRebateDependencyCount > 0 ? ["rebate_dependency_high_or_extreme"] : []),
    ...(highMismatchRiskCount > 0 ? ["leg_mismatch_risk_high"] : [])
  ];
  const verdict: HedgeCycleStabilityAuditReport["verdict"] = datasets.length < 2 ? "needs_more_data" : reasons.some((reason) => reason !== "not_enough_datasets") ? "reject" : stabilityScore < 70 ? "warning" : "pass";
  return { generatedAt: new Date().toISOString(), datasetCount: datasets.length, negativeExpectancyCount, lowProfitFactorCount, highRebateDependencyCount, highMismatchRiskCount, stabilityScore, verdict, reasons, datasets };
}

export function writeHedgeCycleStabilityAudit(report = buildHedgeCycleStabilityAudit(), outputPath = "k线数据分析/indexes/hedge_cycle_stability_audit.json", markdownPath = "k线数据分析/dossiers/hedge_cycle_stability_audit.md"): HedgeCycleStabilityAuditReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, `# HedgeCycle Stability Audit\n\nResearch / Backtest / Paper / Testnet-ready / No Live Execution\n\nVerdict: ${report.verdict}\n\nReasons: ${report.reasons.join(",") || "none"}\n`);
  return report;
}
