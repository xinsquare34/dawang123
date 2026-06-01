import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createDualAccountSignal, listDualAccountSignals, recordDualAccountSignal, summarizeDualAccountSignals, validateDualAccountSignal } from "../src/lib/dualAccountSignalRegistry.ts";

function path() {
  return join(mkdtempSync(join(tmpdir(), "dual-signals-")), "signals.json");
}

test("dual account signal pairs long and short signals", () => {
  assert.equal(createDualAccountSignal({ hedgeSignalId: "h", hedgeCycleId: "c", hedgeIntentId: "i", longLegSignalId: "l", shortLegSignalId: "s", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 2, expectedCombinedCost: 1, executionMismatchRisk: "low" }).pairingStatus, "paired");
});

test("dual account signal blocks missing short", () => {
  assert.equal(createDualAccountSignal({ hedgeSignalId: "h", hedgeCycleId: "c", hedgeIntentId: "i", longLegSignalId: "l", shortLegSignalId: null, targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 2, expectedCombinedCost: 1, executionMismatchRisk: "low" }).finalAction, "blocked");
});

test("dual account signal registry persists records", () => {
  const store = path();
  recordDualAccountSignal(createDualAccountSignal({ hedgeSignalId: "h", hedgeCycleId: "c", hedgeIntentId: "i", longLegSignalId: "l", shortLegSignalId: "s", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 2, expectedCombinedCost: 1, executionMismatchRisk: "low" }), store);
  assert.equal(listDualAccountSignals(store).length, 1);
});

test("dual account signal summary counts eligible paired signals", () => {
  const signal = createDualAccountSignal({ hedgeSignalId: "h", hedgeCycleId: "c", hedgeIntentId: "i", longLegSignalId: "l", shortLegSignalId: "s", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 2, expectedCombinedCost: 1, executionMismatchRisk: "low" });
  assert.equal(summarizeDualAccountSignals([signal]).primaryRankingEligible, 1);
});

test("dual account signal validation rejects execution linkage fields", () => {
  const signal = { ...createDualAccountSignal({ hedgeSignalId: "h", hedgeCycleId: "c", hedgeIntentId: "i", longLegSignalId: "l", shortLegSignalId: "s", targetHedgeRatio: 1, targetNetExposurePct: 0.1, expectedCycleEdge: 2, expectedCombinedCost: 1, executionMismatchRisk: "low" }), orderId: "bad" };
  assert.equal(validateDualAccountSignal(signal).verdict, "blocked");
});
