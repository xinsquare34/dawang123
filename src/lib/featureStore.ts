export type FeatureCategory =
  | "trend"
  | "momentum"
  | "volatility"
  | "volume"
  | "vwap"
  | "relative_strength"
  | "regime"
  | "cost"
  | "risk"
  | "execution_proxy";

export interface FeatureDefinition {
  featureId: string;
  name: string;
  category: FeatureCategory;
  description: string;
  inputFields: string[];
  outputType: "number" | "boolean" | "string";
  lookbackBars: number;
  timeframeDependencies: string[];
  formulaDescription: string;
  usesFutureData: boolean;
  dataLeakageRisk: "low" | "medium" | "high";
  status: "draft" | "active" | "deprecated";
  version: string;
  createdAt: string;
  notes: string[];
}

export interface FeatureStore {
  features: FeatureDefinition[];
  createdAt: string;
  updatedAt: string;
}

function feature(featureId: string, category: FeatureCategory, lookbackBars: number, inputFields = ["timestamp", "open", "high", "low", "close", "volume"]): FeatureDefinition {
  return {
    featureId,
    name: featureId,
    category,
    description: `${featureId} short-term research feature`,
    inputFields,
    outputType: featureId.includes("flag") || featureId.includes("panic") ? "boolean" : "number",
    lookbackBars,
    timeframeDependencies: [],
    formulaDescription: "Computed from current and historical local OHLCV rows only.",
    usesFutureData: false,
    dataLeakageRisk: "low",
    status: "active",
    version: "v1",
    createdAt: new Date(0).toISOString(),
    notes: ["research feature only; no live execution"]
  };
}

export const DEFAULT_FEATURE_DEFINITIONS: FeatureDefinition[] = [
  feature("ema10", "trend", 10),
  feature("ema20", "trend", 20),
  feature("ema50", "trend", 50),
  feature("ema200", "trend", 200),
  feature("ema20_slope", "trend", 20),
  feature("adx", "trend", 14),
  feature("rsi", "momentum", 14),
  feature("roc", "momentum", 10),
  feature("return_3", "momentum", 3),
  feature("return_5", "momentum", 5),
  feature("return_10", "momentum", 10),
  feature("return_20", "momentum", 20),
  feature("macd_histogram", "momentum", 26),
  feature("atr", "volatility", 14),
  feature("atr_pct", "volatility", 14),
  feature("realized_volatility", "volatility", 20),
  feature("candle_range", "volatility", 1),
  feature("wick_ratio", "volatility", 1),
  feature("body_ratio", "volatility", 1),
  feature("volume_ma20", "volume", 20),
  feature("volume_zscore", "volume", 20),
  feature("volume_ratio", "volume", 20),
  feature("abnormal_volume_flag", "volume", 20),
  feature("vwap", "vwap", 20),
  feature("vwap_deviation", "vwap", 20),
  feature("bollinger_zscore", "vwap", 20),
  feature("relative_strength_vs_btc", "relative_strength", 20),
  feature("relative_strength_vs_eth", "relative_strength", 20),
  feature("spread_proxy", "execution_proxy", 1, ["timestamp", "high", "low", "close", "volume"]),
  feature("slippage_proxy", "execution_proxy", 1, ["timestamp", "high", "low", "close", "volume"]),
  feature("volatility_adjusted_slippage", "execution_proxy", 20, ["timestamp", "high", "low", "close", "volume"]),
  feature("drawdown_state", "risk", 20),
  feature("panic_flag", "risk", 20),
  feature("low_liquidity_proxy", "risk", 20),
  feature("rebate_dependency_score", "risk", 1, ["feePaid", "rebateReceived", "netPnLAfterAllCosts"])
];

export function createFeatureStore(features = DEFAULT_FEATURE_DEFINITIONS): FeatureStore {
  return {
    features: [...features],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function validateFeatureNoFutureLeakage(featureDefinition: FeatureDefinition): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (featureDefinition.usesFutureData) reasons.push("uses_future_data");
  if (featureDefinition.status === "active" && featureDefinition.inputFields.length === 0) reasons.push("active_feature_missing_input_fields");
  if (featureDefinition.status === "active" && featureDefinition.usesFutureData) reasons.push("active_feature_cannot_use_future_data");
  return { valid: reasons.length === 0, reasons };
}

export function registerFeature(store: FeatureStore, featureDefinition: FeatureDefinition): FeatureStore {
  const validation = validateFeatureNoFutureLeakage(featureDefinition);
  if (!validation.valid) throw new Error(`invalid_feature_definition:${validation.reasons.join(",")}`);
  const features = store.features.filter((item) => item.featureId !== featureDefinition.featureId);
  features.push(featureDefinition);
  return { ...store, features, updatedAt: new Date().toISOString() };
}

export function listFeatures(store = createFeatureStore()): FeatureDefinition[] {
  return store.features;
}

export function getFeatureById(store: FeatureStore, featureId: string): FeatureDefinition | null {
  return store.features.find((featureDefinition) => featureDefinition.featureId === featureId) ?? null;
}

export function deprecateFeature(store: FeatureStore, featureId: string, note = "deprecated by research review"): FeatureStore {
  return {
    ...store,
    updatedAt: new Date().toISOString(),
    features: store.features.map((item) => item.featureId === featureId ? { ...item, status: "deprecated", notes: [...item.notes, note] } : item)
  };
}

export function computeFeatureCoverageForStrategy(input: {
  store: FeatureStore;
  requiredFeatureIds: string[];
}): { requiredCount: number; coveredCount: number; missingFeatureIds: string[]; coveragePct: number } {
  const active = new Set(input.store.features.filter((featureDefinition) => featureDefinition.status === "active").map((featureDefinition) => featureDefinition.featureId));
  const missingFeatureIds = input.requiredFeatureIds.filter((featureId) => !active.has(featureId));
  const coveredCount = input.requiredFeatureIds.length - missingFeatureIds.length;
  return {
    requiredCount: input.requiredFeatureIds.length,
    coveredCount,
    missingFeatureIds,
    coveragePct: input.requiredFeatureIds.length === 0 ? 1 : coveredCount / input.requiredFeatureIds.length
  };
}

export function buildFeatureDependencyGraph(store: FeatureStore): Record<string, string[]> {
  return Object.fromEntries(store.features.map((featureDefinition) => [featureDefinition.featureId, featureDefinition.inputFields]));
}
