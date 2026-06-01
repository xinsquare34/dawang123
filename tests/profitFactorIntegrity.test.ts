import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { auditProfitFactorIntegrity, writeProfitFactorIntegrityReport } from "../src/lib/profitFactorIntegrity.ts";

function cycle(id: string, longExit: number, shortExit: number) {
  const base = createAccountedHedgeCycle({
    symbol: "BTC",
    timeframe: "15m",
    strategyVersionId: "s",
    hedgeIntentId: `h_${id}`,
    long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: longExit, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 },
    short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: shortExit, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }
  });
  return { ...base, cycleId: id };
}

test("profit factor integrity computes valid hedge-cycle denominator", () => {
  const report = auditProfitFactorIntegrity({ cycles: [cycle("win", 102, 99), cycle("loss", 99, 101)] });
  assert.equal(report.verdict, "pass");
  assert.equal(report.denominatorObserved, true);
  assert.equal(report.profitFactorNet, 1.5);
});

test("profit factor integrity warns when loss denominator is missing", () => {
  const report = auditProfitFactorIntegrity({ cycles: [cycle("win_a", 102, 99), cycle("win_b", 101, 99)] });
  assert.equal(report.verdict, "warning");
  assert.equal(report.status, "insufficient_loss_sample");
  assert.equal(report.profitFactorNet, null);
  assert.ok(report.warnings.includes("profit_factor_loss_denominator_missing"));
});

test("profit factor integrity blocks non hedge-cycle primary scope", () => {
  const report = auditProfitFactorIntegrity({ cycles: [cycle("win", 102, 99)], scope: "single_leg_diagnostic" });
  assert.equal(report.verdict, "blocked");
  assert.ok(report.blockingReasons.includes("profit_factor_scope_not_hedge_cycle_primary"));
});

test("profit factor integrity reports insufficient data without cycles", () => {
  const report = auditProfitFactorIntegrity({ cycles: [] });
  assert.equal(report.status, "insufficient_data");
  assert.equal(report.verdict, "warning");
});

test("profit factor integrity writer persists json", () => {
  const dir = mkdtempSync(join(tmpdir(), "pf-integrity-"));
  const path = join(dir, "report.json");
  writeProfitFactorIntegrityReport(auditProfitFactorIntegrity({ cycles: [cycle("win", 102, 99)] }), path);
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(parsed.noLiveExecution, true);
});
