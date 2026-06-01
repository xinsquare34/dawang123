import test from "node:test";
import assert from "node:assert/strict";
import { runFeeRebateScenarioMatrix } from "../src/lib/feeRebateScenarioMatrix.ts";

test("fee rebate matrix includes no rebate and 60pct rebate", () => {
  const result = runFeeRebateScenarioMatrix({ grossPnL: 30, notional: 10000 });
  assert.equal(result.noRebateResult.rebateRate, 0);
  assert.equal(result.rebate60Result.rebateRate, 0.6);
});

test("fee rebate matrix detects rebate dependency", () => {
  const result = runFeeRebateScenarioMatrix({ grossPnL: 25, notional: 100000 });
  assert.equal(result.verdict, "rebate_dependent");
});

test("fee rebate matrix rejects negative all scenarios", () => {
  const result = runFeeRebateScenarioMatrix({ grossPnL: -10, notional: 10000 });
  assert.equal(result.verdict, "reject");
});

test("fee rebate matrix computes break-even curve", () => {
  const result = runFeeRebateScenarioMatrix({ grossPnL: 50, notional: 10000 });
  assert.ok(result.rebateDependencyCurve.length >= 5);
});

test("fee rebate matrix treats rebate as cost scenario", () => {
  const result = runFeeRebateScenarioMatrix({ grossPnL: 45, notional: 10000, slippageCost: 8 });
  assert.ok(["cost_advantage_candidate", "continue_validation", "rebate_dependent"].includes(result.verdict));
});
