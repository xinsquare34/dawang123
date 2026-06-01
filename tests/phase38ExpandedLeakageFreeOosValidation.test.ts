import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  buildPhase38ExpandedLeakageFreeOosValidationReport,
  writePhase38ExpandedLeakageFreeOosValidationArtifacts
} from "../src/lib/phase38ExpandedLeakageFreeOosValidation.ts";
import type { HedgeCycle } from "../src/lib/hedgeCycle.ts";

function cycle(id: string, iso: string, net: number, netWithoutRebate: number): HedgeCycle {
  const ts = Date.parse(iso) * 1000;
  return {
    cycleId: id,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    openTime: ts,
    closeTime: ts + 900_000_000,
    strategyVersionId: "fixture",
    hedgeIntentId: id,
    longLeg: {} as HedgeCycle["longLeg"],
    shortLeg: {} as HedgeCycle["shortLeg"],
    hedgeRatio: 1,
    grossExposure: 100,
    netExposure: 0,
    netExposurePct: 0,
    totalFee: 0.1,
    totalRebate: net - netWithoutRebate,
    totalSlippage: 0,
    totalFunding: 0,
    executionMismatchCost: 0,
    hedgeCycleGrossPnl: net,
    hedgeCycleNetPnl: net,
    hedgeCycleNetWithoutRebate: netWithoutRebate,
    hedgeCycleNetWithRebate: net,
    rebateDependencyPct: 0.2,
    cycleStatus: "closed",
    cycleVerdict: net > 0 ? "win" : "loss"
  };
}

test("phase38 validates best policy without outcome selection", () => {
  const selectedWin = cycle("win", "2026-01-02T00:00:00.000Z", 2, 1.8);
  const selectedLoss = cycle("loss", "2026-02-02T00:00:00.000Z", -0.2, -0.25);
  const rejected = cycle("rejected", "2026-03-02T00:00:00.000Z", -5, -5.2);
  const report = buildPhase38ExpandedLeakageFreeOosValidationReport({
    policy: { minimumCycleCount: 3, minimumSelectedMonths: 2 },
    report: {
      candidateCycles: [selectedWin, selectedLoss, rejected],
      gates: [
        { timestamp: selectedWin.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 },
        { timestamp: selectedLoss.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 },
        { timestamp: rejected.openTime, edgeToCostRatio: 1, targetNetExposurePct: 0.2 }
      ]
    }
  });
  assert.equal(report.selectedCycleCount, 2);
  assert.equal(report.selectedLossCount, 1);
  assert.equal(report.validationChecks.preTradeOnlySelection, true);
  assert.equal(report.validationChecks.hasLossDenominator, true);
  assert.equal(report.validationChecks.profitFactorAboveOne, true);
  assert.equal(report.verdict, "research_only");
});

test("phase38 reports sparse promising OOS instead of promotion", () => {
  const selectedWin = cycle("win", "2026-01-02T00:00:00.000Z", 2, 1.8);
  const selectedLoss = cycle("loss", "2026-02-02T00:00:00.000Z", -0.2, -0.25);
  const report = buildPhase38ExpandedLeakageFreeOosValidationReport({
    policy: { minimumCycleCount: 30, minimumSelectedMonths: 6 },
    report: {
      candidateCycles: [selectedWin, selectedLoss],
      gates: [
        { timestamp: selectedWin.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 },
        { timestamp: selectedLoss.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 }
      ]
    }
  });
  assert.equal(report.conclusion, "promising_but_under_sampled");
  assert.equal(report.validationChecks.sampleLargeEnough, false);
  assert.equal(report.promotion.liveAllowed, false);
});

test("phase38 fails when no-rebate net is negative", () => {
  const win = cycle("win", "2026-01-02T00:00:00.000Z", 1, -0.2);
  const loss = cycle("loss", "2026-02-02T00:00:00.000Z", -0.1, -0.5);
  const report = buildPhase38ExpandedLeakageFreeOosValidationReport({
    report: {
      candidateCycles: [win, loss],
      gates: [
        { timestamp: win.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 },
        { timestamp: loss.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 }
      ]
    }
  });
  assert.equal(report.conclusion, "fails_oos_validation");
  assert.equal(report.validationChecks.noRebateNetPositive, false);
});

test("phase38 writes markdown and json artifacts", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase38-"));
  const selectedWin = cycle("win", "2026-01-02T00:00:00.000Z", 2, 1.8);
  const report = buildPhase38ExpandedLeakageFreeOosValidationReport({
    report: {
      candidateCycles: [selectedWin],
      gates: [{ timestamp: selectedWin.openTime, edgeToCostRatio: 3, targetNetExposurePct: 0.02 }]
    }
  });
  writePhase38ExpandedLeakageFreeOosValidationArtifacts(report, {
    reportPath: join(dir, "report.json"),
    dossierPath: join(dir, "dossier.md"),
    jsonDossierPath: join(dir, "dossier.json")
  });
  assert.match(readFileSync(join(dir, "dossier.md"), "utf8"), /No Live Execution/);
  assert.equal(JSON.parse(readFileSync(join(dir, "report.json"), "utf8")).phase, "38");
});
