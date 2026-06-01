import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { buildPhase31LossDenominatorValidationReport, writePhase31LossDenominatorValidationArtifacts } from "../src/lib/phase31LossDenominatorValidation.ts";

function winningCycle(id: string, netBoost: number) {
  const cycle = createAccountedHedgeCycle({
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    strategyVersionId: "v",
    hedgeIntentId: `intent_${id}`,
    long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101 + netBoost, quantity: 1, feePaid: 0.01, rebateReceived: 0, slippageCost: 0, fundingCost: 0 },
    short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99, quantity: 1, feePaid: 0.01, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }
  });
  return { ...cycle, cycleId: id };
}

test("phase31 creates stress-only loss denominator without changing primary evidence", () => {
  const report = buildPhase31LossDenominatorValidationReport({ cycles: [winningCycle("a", 0), winningCycle("b", 0.5), winningCycle("c", 1)] });
  assert.equal(report.primaryReplayDenominatorObserved, false);
  assert.equal(report.stressOnly, true);
  assert.equal(report.stressProfitFactorIntegrity.denominatorObserved, true);
  assert.equal(report.verdict, "warning");
  assert.ok(report.warnings.includes("stress_validation_is_not_market_evidence"));
});

test("phase31 blocks empty source", () => {
  const report = buildPhase31LossDenominatorValidationReport({ cycles: [] });
  assert.equal(report.verdict, "blocked");
  assert.ok(report.blockingReasons.includes("source_hedge_cycle_journal_missing_or_empty"));
});

test("phase31 writer persists report and dossier", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase31-denom-"));
  const reportPath = join(dir, "report.json");
  const dossierPath = join(dir, "dossier.md");
  const jsonDossierPath = join(dir, "dossier.json");
  writePhase31LossDenominatorValidationArtifacts(
    buildPhase31LossDenominatorValidationReport({ cycles: [winningCycle("a", 0), winningCycle("b", 0.5)] }),
    { reportPath, dossierPath, jsonDossierPath }
  );
  const parsed = JSON.parse(readFileSync(reportPath, "utf8"));
  assert.equal(parsed.noLiveExecution, true);
  assert.match(readFileSync(dossierPath, "utf8"), /No Live Execution/);
});
