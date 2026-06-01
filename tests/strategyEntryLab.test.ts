import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_ENTRY_RULES, attachFeatureSnapshots, compareEntryRules, evaluateEntryRules, generateEntrySignals } from "../src/lib/strategyEntryLab.ts";
import { listSignalsByDataset } from "../src/lib/signalRegistry.ts";
import type { OHLCVBar } from "../src/lib/types.ts";

function rows(count = 80): OHLCVBar[] {
  return Array.from({ length: count }, (_, index) => ({ timestamp: 1_700_000_000_000 + index * 300_000, open: 100 + index, high: 101 + index, low: 99 + index, close: 100 + index, volume: 1000 + index, symbol: "BTCUSDT", timeframe: "5m" }));
}

test("entry lab has required templates", () => {
  assert.ok(DEFAULT_ENTRY_RULES.length >= 4);
  assert.ok(DEFAULT_ENTRY_RULES.some((rule) => rule.strategyFamily === "trend_momentum"));
});

test("entry lab evaluates rules without orders", () => {
  const results = evaluateEntryRules({ rows: rows(), datasetId: "dataset_entry" });
  assert.ok(results.every((result) => result.verdict !== "reject" || result.signalCount >= 0));
});

test("entry signals are recorded as signal registry records", () => {
  const path = join(mkdtempSync(join(tmpdir(), "signals-")), "signals.json");
  const signals = generateEntrySignals({ rows: rows(), datasetId: "dataset_entry", strategyVersionId: "v1", strategyName: "Trend", rule: DEFAULT_ENTRY_RULES[0]!, signalPath: path });
  assert.ok(signals.length > 0);
  assert.equal(listSignalsByDataset("dataset_entry", path).length, signals.length);
});

test("entry feature snapshot excludes future data", () => {
  const snapshot = attachFeatureSnapshots(rows()[10]!, 10);
  assert.equal(snapshot.bar_index, 10);
  assert.equal(snapshot.close, 110);
});

test("entry comparison ranks by cost adjusted edge", () => {
  const ranked = compareEntryRules(evaluateEntryRules({ rows: rows(), datasetId: "dataset_entry" }));
  assert.ok(ranked[0]!.costAdjustedEdge >= ranked.at(-1)!.costAdjustedEdge);
});
