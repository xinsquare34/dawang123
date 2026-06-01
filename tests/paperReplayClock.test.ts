import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializePaperReplay, recordSignalDuringReplay, runReplayToEnd, stepReplay } from "../src/lib/paperReplayClock.ts";
import type { OHLCVBar } from "../src/lib/types.ts";

function rows(count = 50): OHLCVBar[] {
  return Array.from({ length: count }, (_, index) => ({ timestamp: 1_700_000_000_000 + index * 300_000, open: 100, high: 101, low: index % 13 === 0 ? 97 : 99, close: index % 13 === 0 ? 98 : 100 + index * 0.01, volume: 1000, symbol: "BTCUSDT", timeframe: "5m" }));
}

const baseConfig = {
  datasetId: "dataset_replay",
  rows: rows(),
  startIndex: 0,
  endIndex: 40,
  speedMode: "instant" as const,
  strategyCandidateId: "candidate_replay",
  initialVirtualBalance: 10000,
  costScenario: "normal",
  recordSignals: false,
  recordFailures: false
};

test("paper replay initializes with one visible row", () => {
  assert.equal(initializePaperReplay(baseConfig).visibleRowsCount, 1);
});

test("paper replay step only advances visible rows", () => {
  const state = stepReplay(baseConfig, initializePaperReplay(baseConfig));
  assert.equal(state.currentIndex, 1);
  assert.equal(state.visibleRowsCount, 2);
});

test("paper replay records signals when enabled", () => {
  const dir = mkdtempSync(join(tmpdir(), "paper-signals-"));
  const config = { ...baseConfig, recordSignals: true, signalPath: join(dir, "signals.json") };
  const signal = recordSignalDuringReplay(config, { ...initializePaperReplay(config), currentIndex: 15, currentTimestamp: config.rows[15]!.timestamp, visibleRowsCount: 16 });
  assert.ok(signal);
  assert.equal(signal?.finalAction, "paper_simulation");
});

test("paper replay runs to end without live execution", () => {
  const result = runReplayToEnd(baseConfig);
  assert.equal(result.datasetId, "dataset_replay");
  assert.ok(result.replaySeries.length > 0);
});

test("paper replay records failures when enabled", () => {
  const dir = mkdtempSync(join(tmpdir(), "paper-failures-"));
  const result = runReplayToEnd({ ...baseConfig, recordFailures: true, failurePath: join(dir, "failures.json") });
  assert.ok(result.failureMemories.length > 0);
});
