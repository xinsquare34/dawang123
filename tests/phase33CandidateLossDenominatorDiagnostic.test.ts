import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { buildPhase33CandidateLossDenominatorDiagnosticReport, writePhase33CandidateLossDenominatorDiagnosticArtifacts } from "../src/lib/phase33CandidateLossDenominatorDiagnostic.ts";

function cycle(id: string, net: "win" | "loss", month = "2026-01") {
  const entryTime = Date.parse(`${month}-02T00:00:00.000Z`) * 1000;
  const base = createAccountedHedgeCycle({
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    strategyVersionId: "rv",
    hedgeIntentId: `intent_${id}`,
    long: { entryTime, exitTime: entryTime + 900_000_000, entryPrice: 100, exitPrice: net === "win" ? 102 : 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 },
    short: { entryTime, exitTime: entryTime + 900_000_000, entryPrice: 100, exitPrice: net === "win" ? 99 : 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }
  });
  return { ...base, cycleId: id };
}

test("phase33 detects candidate loss denominator while accepted set remains capped", () => {
  const accepted = cycle("accepted", "win");
  const rejectedLoss = cycle("rejected_loss", "loss");
  const rejectedLossTwo = cycle("rejected_loss_two", "loss");
  const report = buildPhase33CandidateLossDenominatorDiagnosticReport({
    report: {
      candidateCycles: [accepted, rejectedLoss, rejectedLossTwo],
      acceptedPrimaryCycles: [accepted],
      cycleReviews: [
        { cycleId: rejectedLoss.cycleId, accepted: false, reasons: ["cycle_no_rebate_margin_too_thin"] },
        { cycleId: rejectedLossTwo.cycleId, accepted: false, reasons: ["cycle_no_rebate_margin_too_thin"] }
      ]
    }
  });
  assert.equal(report.candidateProfitFactorIntegrity.denominatorObserved, true);
  assert.equal(report.acceptedProfitFactorIntegrity.denominatorObserved, false);
  assert.equal(report.candidateLossCount, 2);
  assert.equal(report.gateInterpretation, "gate_blocks_unprofitable_candidate_pool");
});

test("phase33 builds rejected reason breakdown", () => {
  const accepted = cycle("accepted", "win");
  const rejectedLoss = cycle("rejected_loss", "loss", "2026-02");
  const report = buildPhase33CandidateLossDenominatorDiagnosticReport({
    report: {
      candidateCycles: [accepted, rejectedLoss],
      acceptedPrimaryCycles: [accepted],
      cycleReviews: [{ cycleId: rejectedLoss.cycleId, accepted: false, reasons: ["cycle_fee_to_gross_edge_too_high"] }]
    }
  });
  assert.equal(report.rejectedLossReasonBreakdown[0]?.reason, "cycle_fee_to_gross_edge_too_high");
  assert.equal(report.monthBreakdown.some((row) => row.month === "2026-02" && row.candidateLosingCount === 1), true);
});

test("phase33 writer persists report and no-live dossier", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase33-"));
  const reportPath = join(dir, "report.json");
  const dossierPath = join(dir, "dossier.md");
  const jsonDossierPath = join(dir, "dossier.json");
  writePhase33CandidateLossDenominatorDiagnosticArtifacts(
    buildPhase33CandidateLossDenominatorDiagnosticReport({ report: { candidateCycles: [], acceptedPrimaryCycles: [], cycleReviews: [] } }),
    { reportPath, dossierPath, jsonDossierPath }
  );
  assert.equal(JSON.parse(readFileSync(reportPath, "utf8")).noLiveExecution, true);
  assert.match(readFileSync(dossierPath, "utf8"), /No Live Execution/);
});
