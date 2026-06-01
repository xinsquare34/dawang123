export interface HedgeStrategyVariantV3 {
  variantId: "high_quality_balanced_hedge_v3" | "no_rebate_survival_v3" | "failed_breakout_blocked_v3" | "low_turnover_edge_v3" | "retest_only_hedge_v3" | "small_size_warning_hedge_v3" | "combined_strict_v3";
  entryConditions: string[];
  noTradeConditions: string[];
  noRebateGate: string;
  failedBreakoutGate: string;
  minimumEdgeRatio: number;
  targetHedgeRatio: number;
  maxNetExposurePct: number;
  mismatchDefense: string;
  expectedTradeFrequency: "very_low" | "low" | "moderate";
}

export function createHedgeStrategyVariantSetV3(): HedgeStrategyVariantV3[] {
  const base = {
    noRebateGate: "net expected without rebate must be non-negative or near neutral",
    failedBreakoutGate: "failed breakout high risk is no-trade",
    maxNetExposurePct: 0.12,
    mismatchDefense: "one-leg missing or timeout blocks candidate"
  };
  return [
    { ...base, variantId: "high_quality_balanced_hedge_v3", entryConditions: ["regime high quality", "edge ratio >= 2"], noTradeConditions: ["failed breakout", "rebate dependent"], minimumEdgeRatio: 2, targetHedgeRatio: 1, expectedTradeFrequency: "very_low" },
    { ...base, variantId: "no_rebate_survival_v3", entryConditions: ["no rebate survival pass"], noTradeConditions: ["no rebate negative"], minimumEdgeRatio: 1.8, targetHedgeRatio: 1, expectedTradeFrequency: "low" },
    { ...base, variantId: "failed_breakout_blocked_v3", entryConditions: ["no failed breakout signature"], noTradeConditions: ["close back inside range", "wick rejection high"], minimumEdgeRatio: 1.6, targetHedgeRatio: 1, expectedTradeFrequency: "very_low" },
    { ...base, variantId: "low_turnover_edge_v3", entryConditions: ["low churn risk", "edge ratio >= 2"], noTradeConditions: ["turnover/net profit high"], minimumEdgeRatio: 2, targetHedgeRatio: 1, expectedTradeFrequency: "very_low" },
    { ...base, variantId: "retest_only_hedge_v3", entryConditions: ["retest held"], noTradeConditions: ["direct breakout only"], minimumEdgeRatio: 1.8, targetHedgeRatio: 1, expectedTradeFrequency: "low" },
    { ...base, variantId: "small_size_warning_hedge_v3", entryConditions: ["warning quality only"], noTradeConditions: ["hard block"], minimumEdgeRatio: 1.5, targetHedgeRatio: 1, expectedTradeFrequency: "moderate" },
    { ...base, variantId: "combined_strict_v3", entryConditions: ["all gates pass", "low churn", "no rebate survival"], noTradeConditions: ["any hard block", "rebate dependent", "failed breakout"], minimumEdgeRatio: 2, targetHedgeRatio: 1, expectedTradeFrequency: "very_low" }
  ];
}

export function getHedgeStrategyVariantV3(variantId: HedgeStrategyVariantV3["variantId"]): HedgeStrategyVariantV3 | null {
  return createHedgeStrategyVariantSetV3().find((variant) => variant.variantId === variantId) ?? null;
}
