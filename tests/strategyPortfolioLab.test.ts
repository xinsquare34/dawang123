import test from "node:test";
import assert from "node:assert/strict";
import { computeDiversificationScore, computePnLContribution, computeStrategyCorrelationMatrix, createStrategyPortfolio, detectSimultaneousLossEvents, generatePortfolioReport } from "../src/lib/strategyPortfolioLab.ts";

test("strategy portfolio creates equal weights", () => {
  const portfolio = createStrategyPortfolio({ name: "p", strategyVersions: ["a", "b"] });
  assert.equal(portfolio.weights.a, 0.5);
});

test("strategy portfolio computes correlation matrix", () => {
  const matrix = computeStrategyCorrelationMatrix({ a: [1, 2, 3], b: [1, 2, 3] });
  assert.ok(Math.abs(Number(matrix[0]?.[1]) - 1) < 1e-12);
});

test("strategy portfolio computes PnL contribution", () => {
  const portfolio = createStrategyPortfolio({ name: "p", strategyVersions: ["a"], weights: { a: 0.5 } });
  assert.equal(computePnLContribution(portfolio, { a: [1, 1] }).a, 1);
});

test("strategy portfolio detects simultaneous losses", () => {
  assert.equal(detectSimultaneousLossEvents({ a: [-1, 1], b: [-2, -1] }), 1);
});

test("strategy portfolio report flags concentration risk", () => {
  const portfolio = createStrategyPortfolio({ name: "p", strategyVersions: ["a", "b"], weights: { a: 0.8, b: 0.2 } });
  const report = generatePortfolioReport(portfolio, { a: [1, -1], b: [0.5, -0.5] });
  assert.equal(report.concentrationRisk, "high");
  assert.ok(computeDiversificationScore(report.correlationMatrix) >= 0);
});
