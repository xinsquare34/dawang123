import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPhase34BorderlineAcceptedCycleProbeReport, writePhase34BorderlineAcceptedCycleProbeArtifacts } from "../src/lib/phase34BorderlineAcceptedCycleProbe.ts";
import type { HedgeCycle } from "../src/lib/hedgeCycle.ts";

function cycle(id: string, net: number, netWithoutRebate: number, rebateDependencyPct: number, grossPnl = 2): HedgeCycle {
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
    hedgeCycleGrossPnl: grossPnl,
    hedgeCycleNetPnl: net,
    hedgeCycleNetWithoutRebate: netWithoutRebate,
    hedgeCycleNetWithRebate: net,
    rebateDependencyPct,
    cycleStatus: "closed",
    cycleVerdict: net > 0 ? "win" : "loss"
  };
}

test("phase34 proves current safe gate can still miss loss denominator", () => {
  const report = buildPhase34BorderlineAcceptedCycleProbeReport({
    report: {
      candidateCycles: [
        cycle("win_1", 1.2, 0.9, 0.25),
        cycle("win_2", 0.8, 0.5, 0.37),
        cycle("loss_violates_no_rebate", -0.4, -0.8, 0.2)
      ],
      acceptedPrimaryCycles: [cycle("win_1", 1.2, 0.9, 0.25), cycle("win_2", 0.8, 0.5, 0.37)]
    }
  });
  assert.equal(report.baselineLossDenominatorObserved, false);
  assert.equal(report.structuralFinding, "per_cycle_no_rebate_survival_blocks_loss_denominator");
  assert.ok(report.warnings.includes("loss_denominator_requires_no_rebate_gate_violation_under_current_candidate_pool"));
});

test("phase34 marks loss-denominator probes diagnostic only", () => {
  const report = buildPhase34BorderlineAcceptedCycleProbeReport({
    report: {
      candidateCycles: [
        cycle("win_1", 2, 1.5, 0.25),
        cycle("loss_1", -0.2, -0.7, 0.2)
      ],
      acceptedPrimaryCycles: [cycle("win_1", 2, 1.5, 0.25)]
    }
  });
  const lossProbe = report.probeResults.find((item) => item.profitFactorIntegrity.denominatorObserved);
  assert.ok(lossProbe);
  assert.equal(lossProbe?.verdict, "diagnostic_loss_denominator");
  assert.ok(lossProbe?.warnings.includes("diagnostic_only_not_promotable"));
});

test("phase34 writer persists no-live artifacts", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase34-"));
  const report = writePhase34BorderlineAcceptedCycleProbeArtifacts(
    buildPhase34BorderlineAcceptedCycleProbeReport({
      report: {
        candidateCycles: [cycle("win_1", 1, 0.6, 0.3)],
        acceptedPrimaryCycles: [cycle("win_1", 1, 0.6, 0.3)]
      }
    }),
    {
      reportPath: join(dir, "report.json"),
      dossierPath: join(dir, "dossier.md"),
      jsonDossierPath: join(dir, "dossier.json")
    }
  );
  assert.equal(report.noLiveExecution, true);
});
