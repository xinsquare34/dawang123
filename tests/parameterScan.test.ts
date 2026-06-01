import test from "node:test";
import assert from "node:assert/strict";
import { generateMockOHLCV } from "../src/lib/mockData.ts";
import { markBestCandidatesUnreliableIfLedgerMissing, runParameterScan, trendParameterGrid } from "../src/lib/parameterScan.ts";

test("MultipleTestingLedger records parameter count", () => {
  assert.equal(trendParameterGrid().length, 324);
  const scan = runParameterScan({ bars: generateMockOHLCV(120), strategyId: "trend_momentum", limit: 9 });
  assert.equal(scan.ledger.testedParameterSets, 9);
  assert.equal(scan.ledger.ledgerRequired, true);
  assert.equal(scan.ledger.ledgerPresent, true);
  assert.deepEqual(scan.ledger.testedStrategies, ["trend_momentum"]);
});

test("parameter scan raises overfit warning when parameter count exceeds 100", () => {
  const scan = runParameterScan({ bars: generateMockOHLCV(180), strategyId: "trend_momentum", limit: 101 });
  assert.equal(scan.ledger.overfitWarning, true);
});

test("missing ledger marks selected best candidates unreliable", () => {
  const scan = runParameterScan({ bars: generateMockOHLCV(180), strategyId: "trend_momentum", limit: 3 });
  const candidates = scan.bestCandidates.length > 0 ? scan.bestCandidates : scan.reports.slice(0, 1);
  const unreliable = markBestCandidatesUnreliableIfLedgerMissing(candidates, undefined);
  assert.equal(unreliable[0]?.verdict, "unreliable");
  assert.ok(unreliable[0]?.reasons.includes("multiple_testing_ledger_missing"));
});

test("sample out-of-sample failure rejects best candidates", () => {
  const scan = runParameterScan({ bars: generateMockOHLCV(180), strategyId: "trend_momentum", limit: 3, outOfSamplePassed: false });
  assert.equal(scan.ledger.outOfSampleRejected, true);
  assert.equal(scan.ledger.overfitWarning, true);
  assert.ok(scan.bestCandidates.every((candidate) => candidate.verdict === "reject"));
});
