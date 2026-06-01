import test from "node:test";
import assert from "node:assert/strict";
import { bridgeEntrySignalsToRegistry, bridgeReplaySignalsToRegistry, validateSignalRegistryCoverage } from "../src/lib/signalRegistryBridge.ts";
import type { SignalRecord } from "../src/lib/signalRegistry.ts";

function signal(id: string): SignalRecord {
  return { signalId: id, createdAt: "now", datasetId: "d1", strategyVersionId: "v1", strategyName: "s", symbol: "BTC", timeframe: "5m", timestamp: 1, barIndex: 1, regime: "range", signalType: "reject_signal", featureSnapshot: {}, expectedEdge: 0, confidence: 0.1, costEstimate: 0.001, riskFlags: [], finalAction: "reject" };
}

test("signal bridge passes complete coverage", () => {
  assert.equal(validateSignalRegistryCoverage({ expectedSignals: [signal("s1")], recordedSignals: [signal("s1")] }).verdict, "pass");
});

test("signal bridge warns on missing coverage", () => {
  assert.equal(validateSignalRegistryCoverage({ expectedSignals: [signal("s1")], recordedSignals: [] }).verdict, "warning");
});

test("signal bridge summarizes rejected signals", () => {
  assert.equal(bridgeEntrySignalsToRegistry([signal("s1")]).rejectedSignalCount, 1);
});

test("signal bridge groups by regime", () => {
  assert.equal(bridgeEntrySignalsToRegistry([signal("s1")]).byRegime.range, 1);
});

test("signal bridge accepts replay result shape", () => {
  const report = bridgeReplaySignalsToRegistry({ signals: [signal("s1")] } as never);
  assert.equal(report.recordedSignalCount, 1);
});
