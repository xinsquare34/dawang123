import test from "node:test";
import assert from "node:assert/strict";
import { runBacktestFromOhlcv } from "../src/lib/backtest.ts";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { evaluatePortfolioRisk } from "../src/lib/portfolioRisk.ts";

test("portfolio risk report includes exposure and breach fields", () => {
  const report = runBacktestFromOhlcv(loadDatasetBars("trend_up_5m"), { strategyId: "trend_momentum" });
  const risk = evaluatePortfolioRisk({ report });
  assert.ok("exposureBreachCount" in risk);
  assert.ok("hedgeFailureCount" in risk);
});

test("portfolio risk rejects hedge failure", () => {
  const report = runBacktestFromOhlcv(loadDatasetBars("trend_up_5m"), { strategyId: "trend_momentum" });
  const risk = evaluatePortfolioRisk({ report, hedgeBook: { ...report.hedgeBook, riskState: "hedge_failure" } });
  assert.equal(risk.riskVerdict, "reject");
  assert.ok(risk.breachReasons.includes("hedge_failure"));
});

test("portfolio risk observes exposure breaches", () => {
  const report = runBacktestFromOhlcv(loadDatasetBars("trend_up_5m"), { strategyId: "trend_momentum" });
  const risk = evaluatePortfolioRisk({ report, hedgeBook: { ...report.hedgeBook, grossExposure: 100000, netExposure: 90000, hedgeRatio: 10 } });
  assert.ok(risk.exposureBreachCount > 0);
});
