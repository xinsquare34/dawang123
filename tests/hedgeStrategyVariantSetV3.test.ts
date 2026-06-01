import test from "node:test";
import assert from "node:assert/strict";
import { createHedgeStrategyVariantSetV3, getHedgeStrategyVariantV3 } from "../src/lib/hedgeStrategyVariantSetV3.ts";

test("variant set includes seven v3 variants", () => {
  assert.equal(createHedgeStrategyVariantSetV3().length, 7);
});

test("variant set includes combined strict", () => {
  assert.equal(getHedgeStrategyVariantV3("combined_strict_v3")?.variantId, "combined_strict_v3");
});

test("combined strict has very low frequency", () => {
  assert.equal(getHedgeStrategyVariantV3("combined_strict_v3")?.expectedTradeFrequency, "very_low");
});

test("variants define no-rebate gate", () => {
  assert.ok(createHedgeStrategyVariantSetV3().every((variant) => variant.noRebateGate.length > 0));
});

test("unknown variant returns null", () => {
  assert.equal(getHedgeStrategyVariantV3("missing" as never), null);
});
