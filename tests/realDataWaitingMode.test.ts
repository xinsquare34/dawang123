import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dryRunBatchStrategyLab } from "../src/lib/batchStrategyLabRunner.ts";
import { evaluateRealDataGateFromDirectory } from "../src/lib/realDataGate.ts";

test("waiting mode persists when no user offline files exist", () => {
  assert.equal(evaluateRealDataGateFromDirectory(mkdtempSync(join(tmpdir(), "waiting-data-"))).verdict, "waiting_for_user_data");
});

test("batch strategy lab does not execute without ready data", () => {
  const result = dryRunBatchStrategyLab({ inputDir: mkdtempSync(join(tmpdir(), "waiting-data-")), outputDir: mkdtempSync(join(tmpdir(), "waiting-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: true });
  assert.equal(result.executedCount, 0);
});

test("waiting mode is warning not blocked", () => {
  const result = dryRunBatchStrategyLab({ inputDir: mkdtempSync(join(tmpdir(), "waiting-data-")), outputDir: mkdtempSync(join(tmpdir(), "waiting-out-")), strategyFamily: "trend_momentum", strategyVersionId: "v1", costScenario: "normal", dryRun: true });
  assert.equal(result.auditStatus, "WARNING");
});
