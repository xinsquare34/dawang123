#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { buildHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";
import { computeHedgeCycleMetrics } from "../src/lib/hedgeCycleMetrics.ts";
import { createHedgeCandidate, rerankHedgeCandidatesFromReplay } from "../src/lib/hedgeCandidateRanking.ts";
const stability = buildHedgeCycleStabilityAudit("k线数据分析/dual_account_replays");
const cycles = [];
for (const dataset of stability.datasets) {
  const summaryPath = `k线数据分析/dual_account_replays/replay_summaries/${dataset.replayId}_summary.json`;
  if (existsSync(summaryPath)) cycles.push(...JSON.parse(readFileSync(summaryPath, "utf8")).replayResult.hedgeCycleJournal);
}
const metrics = computeHedgeCycleMetrics(cycles);
const candidate = createHedgeCandidate({ candidateId: "dual_account_reranked_candidate", hedgeCycleIds: cycles.map((cycle) => cycle.cycleId), datasetVersionIds: stability.datasets.map((dataset) => dataset.replayId), dualAccountReplayPresent: stability.datasetCount > 0, humanReviewPresent: false, scoreInput: { metrics, combinedDrawdown: Math.max(0, ...stability.datasets.map((dataset) => dataset.combinedDrawdown)), hedgeRatioDeviation: 0.05, netExposurePct: 0.05, legMismatchRisk: stability.highMismatchRiskCount > 0 ? "high" : "medium", rebateDependencyPct: stability.highRebateDependencyCount > 0 ? 0.8 : 0.2, executionMismatchCostPct: 0.01, costDragPct: metrics.hedgeCycleCostDragPct, failureCount: 0 } });
const report = rerankHedgeCandidatesFromReplay([candidate], existsSync("k线数据分析/indexes/stale_legacy_metrics.json"));
mkdirSync(dirname("k线数据分析/indexes/hedge_candidate_reranking.json"), { recursive: true });
writeFileSync("k线数据分析/indexes/hedge_candidate_reranking.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
