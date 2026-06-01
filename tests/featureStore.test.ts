import test from "node:test";
import assert from "node:assert/strict";
import { buildFeatureDependencyGraph, computeFeatureCoverageForStrategy, createFeatureStore, deprecateFeature, getFeatureById, registerFeature, validateFeatureNoFutureLeakage, type FeatureDefinition } from "../src/lib/featureStore.ts";

test("feature store includes institutional default feature definitions", () => {
  const store = createFeatureStore();
  assert.ok(store.features.length >= 30);
  assert.ok(getFeatureById(store, "ema20"));
  assert.ok(getFeatureById(store, "rebate_dependency_score"));
});

test("feature store rejects active future leakage feature", () => {
  const store = createFeatureStore([]);
  const feature: FeatureDefinition = { featureId: "future_return", name: "future_return", category: "momentum", description: "bad", inputFields: ["close"], outputType: "number", lookbackBars: 1, timeframeDependencies: [], formulaDescription: "future", usesFutureData: true, dataLeakageRisk: "high", status: "active", version: "v1", createdAt: new Date(0).toISOString(), notes: [] };
  assert.throws(() => registerFeature(store, feature), /active_feature_cannot_use_future_data/);
});

test("feature store rejects active feature without inputs", () => {
  const feature: FeatureDefinition = { featureId: "missing_inputs", name: "missing_inputs", category: "risk", description: "bad", inputFields: [], outputType: "number", lookbackBars: 1, timeframeDependencies: [], formulaDescription: "none", usesFutureData: false, dataLeakageRisk: "medium", status: "active", version: "v1", createdAt: new Date(0).toISOString(), notes: [] };
  assert.equal(validateFeatureNoFutureLeakage(feature).valid, false);
});

test("feature coverage computes missing strategy dependencies", () => {
  const coverage = computeFeatureCoverageForStrategy({ store: createFeatureStore(), requiredFeatureIds: ["ema20", "adx", "not_registered"] });
  assert.equal(coverage.coveredCount, 2);
  assert.deepEqual(coverage.missingFeatureIds, ["not_registered"]);
});

test("feature store can deprecate feature", () => {
  const store = deprecateFeature(createFeatureStore(), "ema10");
  assert.equal(getFeatureById(store, "ema10")?.status, "deprecated");
});

test("feature dependency graph exposes input fields", () => {
  const graph = buildFeatureDependencyGraph(createFeatureStore());
  assert.ok(graph.ema20?.includes("close"));
});
