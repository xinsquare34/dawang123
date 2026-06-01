import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertExperimentRecorded, computeParameterSetHash, createExperiment, detectDuplicateExperiment, detectTooManyTrialsWarning, getExperimentById, listExperiments, recordExperimentResult } from "../src/lib/experimentRegistry.ts";

function registryPath(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-exp-")), "experiments.json");
}

test("experiment registry creates and retrieves records", () => {
  const path = registryPath();
  const experiment = createExperiment({ researcher: "codex", strategyName: "trend", strategyVersion: "v1", datasetIds: ["d1"], timeframes: ["5m"], parameterSet: { adx: 20 }, testedParameterCount: 1, randomSeed: 42, validationMethod: "walk_forward", walkForwardConfig: {}, permutationConfig: {}, costModelConfig: {}, notes: [], registryPath: path });
  assert.equal(getExperimentById(experiment.experimentId, path)?.experimentId, experiment.experimentId);
  assert.equal(listExperiments(path).length, 1);
});

test("experiment registry records results and detects duplicates", () => {
  const path = registryPath();
  const first = createExperiment({ researcher: "codex", strategyName: "trend", strategyVersion: "v1", datasetIds: ["d1"], timeframes: ["5m"], parameterSet: { adx: 20 }, testedParameterCount: 1, randomSeed: 42, validationMethod: "walk_forward", walkForwardConfig: {}, permutationConfig: {}, costModelConfig: {}, notes: [], registryPath: path });
  const second = createExperiment({ researcher: "codex", strategyName: "trend", strategyVersion: "v1", datasetIds: ["d1"], timeframes: ["5m"], parameterSet: { adx: 20 }, testedParameterCount: 1, randomSeed: 42, validationMethod: "walk_forward", walkForwardConfig: {}, permutationConfig: {}, costModelConfig: {}, notes: [], registryPath: path });
  const updated = recordExperimentResult({ experimentId: first.experimentId, resultSummary: "done", verdict: "warning", registryPath: path });
  assert.equal(updated.resultSummary, "done");
  assert.equal(detectDuplicateExperiment(second, path), true);
});

test("experiment registry warns on too many trials and missing experiment", () => {
  const path = registryPath();
  for (let index = 0; index < 3; index += 1) {
    createExperiment({ researcher: "codex", strategyName: "trend", strategyVersion: "v1", datasetIds: [`d${index}`], timeframes: ["5m"], parameterSet: { adx: index }, testedParameterCount: 1, randomSeed: 42, validationMethod: "walk_forward", walkForwardConfig: {}, permutationConfig: {}, costModelConfig: {}, notes: [], registryPath: path });
  }
  assert.equal(detectTooManyTrialsWarning({ strategyName: "trend", threshold: 2, registryPath: path }), true);
  assert.throws(() => assertExperimentRecorded("missing", path), /unreproducible/);
  assert.equal(computeParameterSetHash({ a: 1 }).length, 64);
});
