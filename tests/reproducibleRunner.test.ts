import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createExperiment } from "../src/lib/experimentRegistry.ts";
import { loadDatasetBars } from "../src/lib/datasetRegistry.ts";
import { assertReproducibleWithinTolerance, compareRunResults, createRunConfigHash, rerunExperimentById, type ExperimentRunConfig } from "../src/lib/reproducibleRunner.ts";

function tempRegistryPath(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-rerun-")), "experiments.json");
}

function createRegisteredExperiment(registryPath: string) {
  return createExperiment({
    researcher: "codex",
    strategyName: "Trend Momentum",
    strategyVersion: "trend_momentum@1.0.0",
    datasetIds: ["trend_up_5m"],
    timeframes: ["5m"],
    parameterSet: { adx: 20, volumeRatio: 1.2 },
    testedParameterCount: 1,
    randomSeed: 7,
    validationMethod: "walk_forward",
    walkForwardConfig: { trainWindow: 120, testWindow: 40 },
    permutationConfig: { iterations: 500 },
    costModelConfig: { scenario: "normal_exchange_cost" },
    notes: ["reproducible runner test"],
    registryPath
  });
}

function runConfig(experimentId: string, parameterSet: Record<string, number> = { adx: 20, volumeRatio: 1.2 }): ExperimentRunConfig {
  return {
    experimentId,
    strategyVersionId: "trend_momentum@1.0.0",
    datasetIds: ["trend_up_5m"],
    parameterSet,
    randomSeed: 7,
    costScenario: "normal_exchange_cost",
    validationConfig: { method: "walk_forward" },
    permutationConfig: { iterations: 500 },
    walkForwardConfig: { trainWindow: 120, testWindow: 40 },
    promotionGateConfig: { requested: 3 }
  };
}

test("same registered experiment config produces deterministic hashes", () => {
  const registryPath = tempRegistryPath();
  const experiment = createRegisteredExperiment(registryPath);
  const config = runConfig(experiment.experimentId);
  const datasets = { trend_up_5m: loadDatasetBars("trend_up_5m") };
  const first = rerunExperimentById({ experimentId: experiment.experimentId, config, datasets, registryPath });
  const second = rerunExperimentById({ experimentId: experiment.experimentId, config, datasets, registryPath });
  assert.equal(first.status, "completed");
  assert.equal(second.status, "completed");
  assert.equal(first.configHash, second.configHash);
  assert.equal(first.resultHash, second.resultHash);
  assert.doesNotThrow(() => assertReproducibleWithinTolerance(first, second));
});

test("parameter change changes run config hash", () => {
  const base = runConfig("exp");
  const changed = runConfig("exp", { adx: 25, volumeRatio: 1.2 });
  assert.notEqual(createRunConfigHash(base), createRunConfigHash(changed));
});

test("changed dataset input changes reproducible result hash", () => {
  const registryPath = tempRegistryPath();
  const experiment = createRegisteredExperiment(registryPath);
  const config = runConfig(experiment.experimentId);
  const first = rerunExperimentById({ experimentId: experiment.experimentId, config, datasets: { trend_up_5m: loadDatasetBars("trend_up_5m") }, registryPath });
  const second = rerunExperimentById({ experimentId: experiment.experimentId, config, datasets: { trend_up_5m: loadDatasetBars("high_volatility_5m") }, registryPath });
  assert.notEqual(first.resultHash, second.resultHash);
});

test("unreproducible comparison throws when config differs", () => {
  const registryPath = tempRegistryPath();
  const experiment = createRegisteredExperiment(registryPath);
  const datasets = { trend_up_5m: loadDatasetBars("trend_up_5m") };
  const first = rerunExperimentById({ experimentId: experiment.experimentId, config: runConfig(experiment.experimentId), datasets, registryPath });
  const second = rerunExperimentById({ experimentId: experiment.experimentId, config: runConfig(experiment.experimentId, { adx: 25, volumeRatio: 1.2 }), datasets, registryPath });
  const comparison = compareRunResults(first, second);
  assert.equal(comparison.sameConfig, false);
  assert.throws(() => assertReproducibleWithinTolerance(first, second), /unreproducible/);
});

test("missing experiment record cannot be rerun", () => {
  const result = rerunExperimentById({
    experimentId: "missing_experiment",
    config: runConfig("missing_experiment"),
    datasets: { trend_up_5m: loadDatasetBars("trend_up_5m") },
    registryPath: tempRegistryPath()
  });
  assert.equal(result.status, "failed");
  assert.ok(result.warnings.includes("missing_experiment_record"));
});
