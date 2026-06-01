import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bridgeCandidateFailuresToMemory, bridgeFakeBreakoutFailuresToMemory, bridgeReplayFailuresToMemory, validateFailureMemoryCoverage } from "../src/lib/failureMemoryBridge.ts";
import { evaluateFakeBreakoutFilter, buildSyntheticBreakoutObservations } from "../src/lib/fakeBreakoutFilterLab.ts";
import { createStrategyCandidate } from "../src/lib/strategyCandidateRanking.ts";

test("failure bridge passes complete coverage", () => {
  assert.equal(validateFailureMemoryCoverage({ expectedFailureCount: 0, recordedFailures: [] }).verdict, "pass");
});

test("failure bridge warns on missing records", () => {
  assert.equal(validateFailureMemoryCoverage({ expectedFailureCount: 2, recordedFailures: [] }).verdict, "warning");
});

test("failure bridge records candidate downgrade", () => {
  const candidate = createStrategyCandidate({ candidateId: "c1", strategyFamily: "trend", entryRuleId: "e", exitRuleIds: [], stoplossConfig: {}, takeprofitConfig: {}, trailingConfig: {}, timeStopConfig: {}, sizingRuleId: "s", costScenario: "normal", datasets: ["d1"], scoreInputs: { netAfterCost: 1, maxDrawdown: 0.1, stabilityScore: 40, crossRegimeScore: 40, multiTimeframeScore: 40, executionFragilityScore: 80, rebateDependencyScore: 0.8, failureCount: 0, riskBudgetBreaches: 0 } });
  const failures = bridgeCandidateFailuresToMemory({ candidates: [candidate], datasetId: "d1", strategyVersionId: "v1", strategyName: "s", path: join(mkdtempSync(join(tmpdir(), "failure-")), "failures.json") });
  assert.ok(failures.length > 0);
});

test("failure bridge records fake breakout failure", () => {
  const result = evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() });
  const failures = bridgeFakeBreakoutFailuresToMemory({ result, datasetId: "d1", strategyVersionId: "v1", strategyName: "s", path: join(mkdtempSync(join(tmpdir(), "failure-")), "failures.json") });
  assert.equal(failures[0]?.failureCategory, "fake_breakout");
});

test("failure bridge accepts replay failures", () => {
  const report = bridgeReplayFailuresToMemory({ failureMemories: [] } as never);
  assert.equal(report.recordedFailureCount, 0);
});
