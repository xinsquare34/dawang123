import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runReplayToEnd } from "../src/lib/paperReplayClock.ts";
import { loadPaperReplayResult, savePaperReplayResult, summarizePaperReplayArtifact, verifyPaperReplayHash } from "../src/lib/paperReplayStore.ts";
import type { OHLCVBar } from "../src/lib/types.ts";

function rows(): OHLCVBar[] {
  return Array.from({ length: 45 }, (_, index) => ({ timestamp: 1_700_000_000_000 + index * 300000, open: 100, high: 101, low: 99, close: 100 + index * 0.01, volume: 1000 }));
}

test("paper replay store saves replay artifacts", () => {
  const replay = runReplayToEnd({ datasetId: "d1", rows: rows(), startIndex: 0, endIndex: 40, speedMode: "instant", strategyCandidateId: "c1", initialVirtualBalance: 10000, costScenario: "normal", recordSignals: false, recordFailures: false });
  const artifact = savePaperReplayResult({ result: replay, root: mkdtempSync(join(tmpdir(), "replay-store-")) });
  assert.equal(verifyPaperReplayHash(artifact), true);
});

test("paper replay store loads summary", () => {
  const replay = runReplayToEnd({ datasetId: "d1", rows: rows(), startIndex: 0, endIndex: 40, speedMode: "instant", strategyCandidateId: "c1", initialVirtualBalance: 10000, costScenario: "normal", recordSignals: false, recordFailures: false });
  const artifact = savePaperReplayResult({ result: replay, root: mkdtempSync(join(tmpdir(), "replay-store-")) });
  assert.equal(loadPaperReplayResult(artifact.summaryPath).replayId, replay.replayId);
});

test("paper replay store summarizes counts", () => {
  const replay = runReplayToEnd({ datasetId: "d1", rows: rows(), startIndex: 0, endIndex: 40, speedMode: "instant", strategyCandidateId: "c1", initialVirtualBalance: 10000, costScenario: "normal", recordSignals: false, recordFailures: false });
  const artifact = savePaperReplayResult({ result: replay, root: mkdtempSync(join(tmpdir(), "replay-store-")) });
  assert.equal(summarizePaperReplayArtifact(artifact).hashVerified, true);
});

test("paper replay store preserves replay verdict", () => {
  const replay = runReplayToEnd({ datasetId: "d1", rows: rows(), startIndex: 0, endIndex: 40, speedMode: "instant", strategyCandidateId: "c1", initialVirtualBalance: 10000, costScenario: "normal", recordSignals: false, recordFailures: false });
  const artifact = savePaperReplayResult({ result: replay, root: mkdtempSync(join(tmpdir(), "replay-store-")) });
  assert.equal(artifact.verdict, replay.verdict);
});

test("paper replay store writes linked paths", () => {
  const replay = runReplayToEnd({ datasetId: "d1", rows: rows(), startIndex: 0, endIndex: 40, speedMode: "instant", strategyCandidateId: "c1", initialVirtualBalance: 10000, costScenario: "normal", recordSignals: false, recordFailures: false });
  const artifact = savePaperReplayResult({ result: replay, root: mkdtempSync(join(tmpdir(), "replay-store-")) });
  assert.ok(artifact.replaySeriesPath.endsWith("replay_series.json"));
});
