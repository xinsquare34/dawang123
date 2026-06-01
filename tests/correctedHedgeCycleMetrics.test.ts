import test from "node:test";
import assert from "node:assert/strict";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { buildCorrectedHedgeCycleMetricsReport, buildCorrectedPromotionReport, buildCorrectedRobustnessReport } from "../src/lib/correctedHedgeCycleMetrics.ts";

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

test("corrected metrics preserves null profit factor when denominator missing", () => {
  const report = buildCorrectedHedgeCycleMetricsReport({ cycles: [cycle("win", 102, 99)], sourcePath: "x" });
  assert.equal(report.profitFactorIntegrity.denominatorObserved, false);
  assert.equal(report.correctedMetrics.hedgeCycleProfitFactorNet, null);
  assert.ok(report.warnings.includes("profit_factor_capped_until_denominator_observed"));
});

test("corrected robustness caps missing denominator at research only", () => {
  const metrics = buildCorrectedHedgeCycleMetricsReport({ cycles: [cycle("win", 102, 99)], sourcePath: "x" });
  const robustness = buildCorrectedRobustnessReport(metrics);
  assert.equal(robustness.verdict, "research_only");
  assert.ok(robustness.reasons.includes("profit_factor_loss_denominator_missing"));
});

test("corrected promotion never allows testnet or live", () => {
  const metrics = buildCorrectedHedgeCycleMetricsReport({ cycles: [cycle("win", 102, 99), cycle("loss", 99, 101)], sourcePath: "x" });
  const promotion = buildCorrectedPromotionReport(buildCorrectedRobustnessReport(metrics));
  assert.equal(promotion.testnetAllowed, false);
  assert.equal(promotion.liveAllowed, false);
  assert.equal(promotion.apiAllowed, false);
});

test("corrected robustness can observe only when denominator exists and score is high enough", () => {
  const metrics = buildCorrectedHedgeCycleMetricsReport({ cycles: [cycle("win", 102, 99), cycle("loss", 99, 101)], sourcePath: "x" });
  const robustness = buildCorrectedRobustnessReport(metrics);
  assert.ok(["research_only", "observe_only"].includes(robustness.verdict));
});
