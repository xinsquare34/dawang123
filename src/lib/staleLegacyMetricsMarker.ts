import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface StaleLegacyMetric {
  artifactPath: string;
  metricType: string;
  staleReason: "single_account_primary_metric" | "single_leg_pnl_primary" | "missing_hedge_cycle" | "missing_dual_account_replay";
  replacementMetric: string;
  status: "stale" | "diagnostic_only" | "superseded";
}

export interface StaleLegacyMetricsReport {
  generatedAt: string;
  staleCount: number;
  metrics: StaleLegacyMetric[];
  warnings: string[];
}

function walkJsonAndMarkdown(root: string): string[] {
  if (!existsSync(root)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    if (existsSync(path) && statSync(path).isDirectory()) output.push(...walkJsonAndMarkdown(path));
    else if (path.endsWith(".json") || path.endsWith(".md")) output.push(path);
  }
  return output;
}

export function scanLegacySingleAccountArtifacts(root = "k线数据分析"): StaleLegacyMetric[] {
  const files = [
    ...walkJsonAndMarkdown(join(root, "dossiers")),
    ...walkJsonAndMarkdown(join(root, "candidate_rankings")),
    ...walkJsonAndMarkdown(join(root, "indexes"))
  ];
  const metrics: StaleLegacyMetric[] = [];
  for (const path of files) {
    const text = readFileSync(path, "utf8");
    if (/Strategy Candidate Ranking|strategy_candidate|netAfterCostScore|paper_replay_candidate/.test(text) && !/HedgeCycle Primary Metrics/.test(text)) {
      metrics.push({ artifactPath: path, metricType: "legacy_candidate_ranking", staleReason: "missing_hedge_cycle", replacementMetric: "hedgeCycleExpectancyNet", status: "diagnostic_only" });
    }
    if (/single.*account|single.*leg|longLegNetPnl|shortLegNetPnl/i.test(text) && !/diagnostic/i.test(text)) {
      metrics.push({ artifactPath: path, metricType: "legacy_single_leg_metric", staleReason: "single_leg_pnl_primary", replacementMetric: "hedgeCycleNetPnl", status: "stale" });
    }
  }
  return metrics;
}

export function markPhase15MetricsStale(root = "k线数据分析"): StaleLegacyMetricsReport {
  const metrics = scanLegacySingleAccountArtifacts(root);
  return {
    generatedAt: new Date().toISOString(),
    staleCount: metrics.length,
    metrics,
    warnings: metrics.length === 0 ? ["no_legacy_artifacts_detected"] : ["phase15_single_account_metrics_are_diagnostic_only"]
  };
}

export function writeStaleMetricsReport(root = "k线数据分析", outputPath = join(root, "indexes", "stale_legacy_metrics.json")): StaleLegacyMetricsReport {
  const report = markPhase15MetricsStale(root);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
