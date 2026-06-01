import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPhase35OutcomeLeakageAuditReport, writePhase35OutcomeLeakageAuditArtifacts } from "../src/lib/phase35OutcomeLeakageAudit.ts";
import type { HedgeCycle } from "../src/lib/hedgeCycle.ts";

function cycle(id: string, net: number, netWithoutRebate: number): HedgeCycle {
  return {
    cycleId: id,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    openTime: Date.parse("2026-01-01T00:00:00.000Z"),
    closeTime: Date.parse("2026-01-01T01:00:00.000Z"),
    strategyVersionId: "fixture",
    hedgeIntentId: `intent_${id}`,
    longLeg: {} as HedgeCycle["longLeg"],
    shortLeg: {} as HedgeCycle["shortLeg"],
    hedgeRatio: 1,
    grossExposure: 100,
    netExposure: 0,
    netExposurePct: 0,
    totalFee: 0.4,
    totalRebate: net - netWithoutRebate,
    totalSlippage: 0.05,
    totalFunding: 0,
    executionMismatchCost: 0,
    hedgeCycleGrossPnl: net + 0.3,
    hedgeCycleNetPnl: net,
    hedgeCycleNetWithoutRebate: netWithoutRebate,
    hedgeCycleNetWithRebate: net,
    rebateDependencyPct: 0.3,
    cycleStatus: "closed",
    cycleVerdict: net > 0 ? "win" : "loss"
  };
}

const LEAKY_SOURCE = `
function reviewCycleV43(cycle) {
  if (cycle.hedgeCycleNetWithoutRebate < 0) return "cycle_no_rebate_margin_too_thin";
  if (cycle.hedgeCycleNetPnl < 0) return "cycle_turnover_to_net_pnl_too_high";
  return "accepted";
}
`;

test("phase35 detects outcome leakage in v43 review source", () => {
  const report = buildPhase35OutcomeLeakageAuditReport({
    sourceText: LEAKY_SOURCE,
    report: {
      candidateCycles: [cycle("win", 1, 0.7), cycle("loss", -0.5, -0.8)],
      acceptedPrimaryCycles: [cycle("win", 1, 0.7)]
    }
  });
  assert.equal(report.outcomeLeakageDetected, true);
  assert.ok(report.leakyFields.includes("hedgeCycleNetWithoutRebate"));
  assert.ok(report.warnings.includes("outcome_leakage_detected_in_v43_acceptance_review"));
});

test("phase35 leakage-free pool can fail while legacy filtered pool looks clean", () => {
  const report = buildPhase35OutcomeLeakageAuditReport({
    sourceText: LEAKY_SOURCE,
    report: {
      candidateCycles: [cycle("win", 0.2, 0.1), cycle("loss_a", -1.2, -1.5), cycle("loss_b", -0.8, -1)],
      acceptedPrimaryCycles: [cycle("win", 0.2, 0.1)]
    }
  });
  assert.equal(report.legacyOutcomeFiltered.losingCycleCount, 0);
  assert.equal(report.leakageFreePreTrade.losingCycleCount, 2);
  assert.equal(report.correctedInterpretation, "strategy_fails_without_outcome_filter");
  assert.equal(report.correctedPromotion.liveAllowed, false);
});

test("phase35 writer persists research-only no-live artifacts", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase35-"));
  const report = writePhase35OutcomeLeakageAuditArtifacts(
    buildPhase35OutcomeLeakageAuditReport({
      sourceText: LEAKY_SOURCE,
      report: {
        candidateCycles: [cycle("win", 1, 0.7)],
        acceptedPrimaryCycles: [cycle("win", 1, 0.7)]
      }
    }),
    {
      reportPath: join(dir, "report.json"),
      dossierPath: join(dir, "dossier.md"),
      jsonDossierPath: join(dir, "dossier.json")
    }
  );
  assert.equal(report.noLiveExecution, true);
  assert.equal(report.correctedPromotion.testnetAllowed, false);
});
