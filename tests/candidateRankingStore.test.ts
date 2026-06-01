import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listCandidateRankings, loadCandidateRanking, saveCandidateRanking, summarizeCandidateRankingArtifacts, verifyCandidateRankingHash } from "../src/lib/candidateRankingStore.ts";
import { createStrategyCandidate } from "../src/lib/strategyCandidateRanking.ts";

function candidate() {
  return createStrategyCandidate({
    candidateId: "c1",
    strategyFamily: "trend_momentum",
    entryRuleId: "entry",
    exitRuleIds: ["exit"],
    stoplossConfig: {},
    takeprofitConfig: {},
    trailingConfig: {},
    timeStopConfig: {},
    sizingRuleId: "size",
    costScenario: "normal",
    datasets: ["d1", "d2"],
    scoreInputs: { netAfterCost: 10, maxDrawdown: 0.1, stabilityScore: 70, crossRegimeScore: 60, multiTimeframeScore: 55, executionFragilityScore: 20, rebateDependencyScore: 0.1, failureCount: 0, riskBudgetBreaches: 0 }
  });
}

test("candidate ranking store saves hash", () => {
  const artifact = saveCandidateRanking({ datasetId: "d1", strategyVersionId: "v1", candidates: [candidate()], root: mkdtempSync(join(tmpdir(), "ranking-")) });
  assert.equal(verifyCandidateRankingHash(artifact), true);
});

test("candidate ranking store loads artifact", () => {
  const artifact = saveCandidateRanking({ datasetId: "d1", strategyVersionId: "v1", candidates: [candidate()], root: mkdtempSync(join(tmpdir(), "ranking-")) });
  assert.equal(loadCandidateRanking(artifact.path).candidateCount, 1);
});

test("candidate ranking store lists artifacts", () => {
  const root = mkdtempSync(join(tmpdir(), "ranking-"));
  saveCandidateRanking({ datasetId: "d1", strategyVersionId: "v1", candidates: [candidate()], root });
  assert.equal(listCandidateRankings(root).length, 1);
});

test("candidate ranking store summarizes warnings", () => {
  const root = mkdtempSync(join(tmpdir(), "ranking-"));
  const artifact = saveCandidateRanking({ datasetId: "d1", strategyVersionId: "v1", candidates: [candidate()], root });
  assert.equal(summarizeCandidateRankingArtifacts([artifact]).warningCount, 0);
});

test("candidate ranking artifact includes top candidates", () => {
  const artifact = saveCandidateRanking({ datasetId: "d1", strategyVersionId: "v1", candidates: [candidate()], root: mkdtempSync(join(tmpdir(), "ranking-")) });
  assert.equal(artifact.topCandidates[0]?.candidateId, "c1");
});
