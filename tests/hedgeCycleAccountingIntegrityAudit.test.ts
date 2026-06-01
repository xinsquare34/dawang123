import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { auditHedgeCycleAccountingIntegrity, writeHedgeCycleAccountingIntegrityAudit } from "../src/lib/hedgeCycleAccountingIntegrityAudit.ts";

function cycle(id: string) {
  const base = createAccountedHedgeCycle({
    symbol: "BTC",
    timeframe: "15m",
    strategyVersionId: "s",
    hedgeIntentId: `h_${id}`,
    long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 102, quantity: 1, feePaid: 0.1, rebateReceived: 0.06, slippageCost: 0.02, fundingCost: 0.01 },
    short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0.1, rebateReceived: 0.06, slippageCost: 0.02, fundingCost: 0.01 },
    executionMismatchCost: 0.03
  });
  return { ...base, cycleId: id };
}

test("hedge cycle accounting integrity passes correct formulas", () => {
  const report = auditHedgeCycleAccountingIntegrity([cycle("ok")]);
  assert.equal(report.verdict, "pass");
  assert.equal(report.blockedIssueCount, 0);
});

test("hedge cycle accounting integrity blocks missing long leg", () => {
  const broken = { ...cycle("missing"), longLeg: null };
  const report = auditHedgeCycleAccountingIntegrity([broken]);
  assert.equal(report.verdict, "blocked");
  assert.ok(report.issues.some((item) => item.reason === "long_leg_missing"));
});

test("hedge cycle accounting integrity detects leg gross mismatch", () => {
  const broken = cycle("bad");
  broken.longLeg = { ...broken.longLeg!, grossPnl: 999 };
  const report = auditHedgeCycleAccountingIntegrity([broken]);
  assert.equal(report.verdict, "blocked");
  assert.ok(report.issues.some((item) => item.reason === "long_leg_gross_pnl_mismatch"));
});

test("hedge cycle accounting integrity detects cycle net mismatch", () => {
  const broken = { ...cycle("bad_cycle"), hedgeCycleNetPnl: 999 };
  const report = auditHedgeCycleAccountingIntegrity([broken]);
  assert.equal(report.verdict, "blocked");
  assert.ok(report.issues.some((item) => item.reason === "cycle_net_pnl_mismatch"));
});

test("hedge cycle accounting integrity writer persists formula version", () => {
  const dir = mkdtempSync(join(tmpdir(), "accounting-integrity-"));
  const path = join(dir, "report.json");
  writeHedgeCycleAccountingIntegrityAudit(auditHedgeCycleAccountingIntegrity([cycle("ok")]), path);
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(parsed.formulaVersion, "dual_account_hedge_cycle_v1");
});
