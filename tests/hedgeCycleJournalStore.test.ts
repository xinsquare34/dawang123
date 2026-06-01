import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { loadHedgeCycleJournal, saveHedgeCycleJournal, verifyHedgeCycleJournalHash } from "../src/lib/hedgeCycleJournalStore.ts";

function cycle() { return createAccountedHedgeCycle({ symbol: "BTC", timeframe: "5m", strategyVersionId: "s", hedgeIntentId: "h", long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }, short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 } }); }

test("hedge cycle journal store saves journal", () => {
  assert.equal(saveHedgeCycleJournal({ replayId: "r", datasetVersionId: "d", symbol: "BTC", timeframe: "5m", cycles: [cycle()], root: mkdtempSync(join(tmpdir(), "journal-")) }).hedgeCycleCount, 1);
});

test("hedge cycle journal store loads cycles", () => {
  const artifact = saveHedgeCycleJournal({ replayId: "r", datasetVersionId: "d", symbol: "BTC", timeframe: "5m", cycles: [cycle()], root: mkdtempSync(join(tmpdir(), "journal-")) });
  assert.equal(loadHedgeCycleJournal(artifact.path).length, 1);
});

test("hedge cycle journal store verifies hash", () => {
  const artifact = saveHedgeCycleJournal({ replayId: "r", datasetVersionId: "d", symbol: "BTC", timeframe: "5m", cycles: [cycle()], root: mkdtempSync(join(tmpdir(), "journal-")) });
  assert.equal(verifyHedgeCycleJournalHash(artifact), true);
});

test("hedge cycle journal store counts wins", () => {
  const artifact = saveHedgeCycleJournal({ replayId: "r", datasetVersionId: "d", symbol: "BTC", timeframe: "5m", cycles: [cycle()], root: mkdtempSync(join(tmpdir(), "journal-")) });
  assert.equal(artifact.winCount, 1);
});

test("hedge cycle journal store warns empty journal", () => {
  assert.equal(saveHedgeCycleJournal({ replayId: "r", datasetVersionId: "d", symbol: "BTC", timeframe: "5m", cycles: [], root: mkdtempSync(join(tmpdir(), "journal-")) }).verdict, "warning");
});
