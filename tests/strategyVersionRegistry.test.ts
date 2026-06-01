import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertVersionedStrategy, compareStrategyVersions, computeParameterSchemaHash, computeStrategyLogicHash, listStrategyVersions, markDeprecated, registerStrategyVersion } from "../src/lib/strategyVersionRegistry.ts";

function registryPath(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-strategy-")), "strategy_versions.json");
}

function version(path: string, logic = "logic", version = "v1") {
  return registerStrategyVersion({ strategyId: "trend", strategyName: "Trend", version, logicHash: computeStrategyLogicHash(logic), parameterSchemaHash: computeParameterSchemaHash({ adx: "number" }), description: "research", allowedRegimes: ["trend_up"], blockedRegimes: ["panic"], riskRules: ["no real execution"], changeLog: ["init"], status: "research", registryPath: path });
}

test("strategy version registry registers and asserts versioned strategy", () => {
  const path = registryPath();
  const registered = version(path);
  assert.equal(assertVersionedStrategy("trend", "v1", path).logicHash, registered.logicHash);
  assert.equal(listStrategyVersions(path).length, 1);
});

test("strategy version comparison warns on logic change without version bump", () => {
  const path = registryPath();
  const left = version(path, "logic a", "v1");
  const right = { ...left, logicHash: computeStrategyLogicHash("logic b") };
  assert.equal(compareStrategyVersions(left, right).warning, "strategy_logic_changed_without_version_bump");
});

test("strategy version can be deprecated and missing version rejected", () => {
  const path = registryPath();
  version(path);
  assert.equal(markDeprecated("trend", "v1", path).status, "deprecated");
  assert.throws(() => assertVersionedStrategy("trend", "missing", path), /invalid_research_record/);
});
