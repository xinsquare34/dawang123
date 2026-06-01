import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rankRepairedHedgeCandidate, writeRepairedHedgeCandidateRanking } from "../src/lib/repairedHedgeCandidateRanking.ts";
import type { HedgeCycleStabilityAuditReport } from "../src/lib/hedgeCycleStabilityAudit.ts";

function report(expectancy: number, pf: number, highRebate = 0): HedgeCycleStabilityAuditReport {
  return { generatedAt: "x", datasetCount: 4, negativeExpectancyCount: expectancy < 0 ? 4 : 0, lowProfitFactorCount: pf < 1 ? 4 : 0, highRebateDependencyCount: highRebate, highMismatchRiskCount: 0, stabilityScore: 50, verdict: expectancy > 0 && pf >= 1 && highRebate === 0 ? "pass" : "reject", reasons: [], datasets: [{ replayId: "r", symbol: "BTCUSDT", timeframe: "5m", hedgeCycleNetExpectancy: expectancy, hedgeCycleProfitFactorNet: pf, combinedDrawdown: 10, rebateDependency: highRebate ? "high" : "low", legMismatchRisk: "low", exposureVerdict: "pass" }] };
}

test("repaired ranking uses hedge cycle primary", () => {
  const ranking = rankRepairedHedgeCandidate({ phase17: report(-5, 0.5, 4), repaired: report(2, 1.2, 0) });
  assert.equal(ranking.primaryMetric, "hedge_cycle");
});

test("repaired ranking scores improvement", () => {
  const ranking = rankRepairedHedgeCandidate({ phase17: report(-5, 0.5, 4), repaired: report(2, 1.2, 0) });
  assert.ok(ranking.score.totalScore > 0);
});

test("repaired ranking downgrades high rebate", () => {
  const ranking = rankRepairedHedgeCandidate({ phase17: report(-5, 0.5, 4), repaired: report(2, 1.2, 1) });
  assert.ok(ranking.downgradeReasons.includes("rebate_dependency_still_present"));
});

test("repaired ranking can become expanded paper replay candidate", () => {
  const ranking = rankRepairedHedgeCandidate({ phase17: report(-50, 0.1, 4), repaired: report(10, 2, 0) });
  assert.equal(ranking.verdict, "expanded_paper_replay_candidate");
});

test("repaired ranking writes json", () => {
  const dir = mkdtempSync(join(tmpdir(), "ranking-"));
  const path = join(dir, "ranking.json");
  writeRepairedHedgeCandidateRanking(rankRepairedHedgeCandidate({ phase17: report(-5, 0.5, 4), repaired: report(2, 1.2, 0) }), path);
  assert.match(readFileSync(path, "utf8"), /hedge_cycle/);
});
