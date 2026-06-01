import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPhase36LeakageFreeRelativeValueV44Report, writePhase36LeakageFreeRelativeValueV44Artifacts } from "../src/lib/phase36LeakageFreeRelativeValueV44.ts";
import type { HedgeCycle } from "../src/lib/hedgeCycle.ts";

function cycle(id: string, ts: number, net: number, netWithoutRebate: number): HedgeCycle {
  return {
    cycleId: id,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    openTime: ts,
    closeTime: ts + 900_000,
    strategyVersionId: "fixture",
    hedgeIntentId: `intent_${id}`,
    longLeg: {} as HedgeCycle["longLeg"],
    shortLeg: {} as HedgeCycle["shortLeg"],
    hedgeRatio: 1,
    grossExposure: 100,
    netExposure: 0,
    netExposurePct: 0,
    totalFee: 0.2,
    totalRebate: net - netWithoutRebate,
    totalSlippage: 0.03,
    totalFunding: 0,
    executionMismatchCost: 0,
    hedgeCycleGrossPnl: net + 0.2,
    hedgeCycleNetPnl: net,
    hedgeCycleNetWithoutRebate: netWithoutRebate,
    hedgeCycleNetWithRebate: net,
    rebateDependencyPct: 0.2,
    cycleStatus: "closed",
    cycleVerdict: net > 0 ? "win" : "loss"
  };
}

test("phase36 selects only by pre-trade edge and net exposure", () => {
  const base = Date.parse("2026-01-01T00:00:00.000Z");
  const report = buildPhase36LeakageFreeRelativeValueV44Report({
    report: {
      candidateCycles: [
        cycle("selected_win", base, 1, 0.8),
        cycle("selected_loss", base + 900_000, -0.2, -0.1),
        cycle("edge_rejected", base + 1_800_000, 5, 4),
        cycle("exposure_rejected", base + 2_700_000, 5, 4)
      ],
      gates: [
        { timestamp: base, edgeToCostRatio: 3.2, targetNetExposurePct: 0.05 },
        { timestamp: base + 900_000, edgeToCostRatio: 3.1, targetNetExposurePct: 0.06 },
        { timestamp: base + 1_800_000, edgeToCostRatio: 1.8, targetNetExposurePct: 0.05 },
        { timestamp: base + 2_700_000, edgeToCostRatio: 3.2, targetNetExposurePct: 0.2 }
      ]
    },
    policy: { minCycleCountForResearchPass: 2, maxRebateContributionPct: 10 }
  });
  assert.deepEqual(report.selectedCycleIds, ["selected_win", "selected_loss"]);
  assert.equal(report.preTradeOnlyChecks.usesOutcomeFieldsForSelection, false);
  assert.equal(report.profitFactorIntegrity.denominatorObserved, true);
});

test("phase36 never promotes to api testnet or live", () => {
  const report = buildPhase36LeakageFreeRelativeValueV44Report({
    report: { candidateCycles: [], gates: [] }
  });
  assert.equal(report.promotion.apiAllowed, false);
  assert.equal(report.promotion.testnetAllowed, false);
  assert.equal(report.promotion.liveAllowed, false);
  assert.equal(report.promotion.maxAllowedStage, "research_only");
});

test("phase36 writer persists selected cycle journal", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase36-"));
  const ts = Date.parse("2026-01-01T00:00:00.000Z");
  const report = writePhase36LeakageFreeRelativeValueV44Artifacts(
    buildPhase36LeakageFreeRelativeValueV44Report({
      report: {
        candidateCycles: [cycle("selected", ts, 1, 0.7)],
        gates: [{ timestamp: ts, edgeToCostRatio: 3, targetNetExposurePct: 0.05 }]
      }
    }),
    {
      reportPath: join(dir, "report.json"),
      dossierPath: join(dir, "dossier.md"),
      jsonDossierPath: join(dir, "dossier.json"),
      selectedCyclesPath: join(dir, "journal.json")
    }
  );
  assert.equal(report.noLiveExecution, true);
  assert.equal(report.selectedCycleCount, 1);
});
