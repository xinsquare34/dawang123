import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase37LeakageFreePolicyGridReport } from "../src/lib/phase37LeakageFreePolicyGrid.ts";
import type { HedgeCycle } from "../src/lib/hedgeCycle.ts";

function cycle(id: string, ts: number, net: number, netWithoutRebate: number): HedgeCycle {
  return {
    cycleId: id,
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    openTime: ts,
    closeTime: ts + 900_000,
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

test("phase37 finds a leakage-free non-rebate-dependent small candidate", () => {
  const ts = Date.parse("2026-01-01T00:00:00.000Z");
  const report = buildPhase37LeakageFreePolicyGridReport({
    minimumSample: 5,
    report: {
      candidateCycles: [
        cycle("win", ts, 2, 1.8),
        cycle("loss", ts + 900_000, -0.2, -0.3),
        cycle("reject", ts + 1_800_000, -3, -3.2)
      ],
      gates: [
        { timestamp: ts, edgeToCostRatio: 3, targetNetExposurePct: 0.04 },
        { timestamp: ts + 900_000, edgeToCostRatio: 3, targetNetExposurePct: 0.04 },
        { timestamp: ts + 1_800_000, edgeToCostRatio: 1, targetNetExposurePct: 0.2 }
      ]
    }
  });
  assert.ok(report.bestNonRebateDependentPolicy);
  assert.equal(report.bestNonRebateDependentPolicy?.passesLossDenominator, true);
  assert.equal(report.bestNonRebateDependentPolicy?.passesNoRebateNet, true);
  assert.equal(report.verdict, "research_only");
});

test("phase37 rejects grids with no viable pretrade policy", () => {
  const ts = Date.parse("2026-01-01T00:00:00.000Z");
  const report = buildPhase37LeakageFreePolicyGridReport({
    report: {
      candidateCycles: [cycle("loss", ts, -1, -1.2)],
      gates: [{ timestamp: ts, edgeToCostRatio: 3, targetNetExposurePct: 0.04 }]
    }
  });
  assert.equal(report.bestNonRebateDependentPolicy, null);
  assert.equal(report.conclusion, "no_leakage_free_policy_survives");
});
