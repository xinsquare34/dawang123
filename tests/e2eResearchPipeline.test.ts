import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runSyntheticPipeline, runUserOfflinePipeline, summarizePipelineResult, validatePipelineOutput } from "../src/lib/e2eResearchPipeline.ts";

function writeOfflineFixture(): { csvPath: string; metadataPath: string; outputDir: string } {
  const root = mkdtempSync(join(tmpdir(), "hermes-e2e-offline-"));
  const csvPath = join(root, "BTCUSDT_5m_user_offline.csv");
  const metadataPath = join(root, "BTCUSDT_5m_user_offline.meta.json");
  const outputDir = join(root, "research");
  const lines = ["timestamp,open,high,low,close,volume,symbol,timeframe"];
  for (let index = 0; index < 220; index += 1) {
    const price = 100 + index * 0.03 + Math.sin(index / 7) * 0.5;
    lines.push(`${1700000000000 + index * 300000},${price},${price + 0.5},${price - 0.5},${price + 0.1},${100 + index},BTCUSDT,5m`);
  }
  writeFileSync(csvPath, `${lines.join("\n")}\n`);
  writeFileSync(metadataPath, JSON.stringify({
    sourceLabel: "user_offline_export",
    exchangeLabel: "user_provided_exchange_name",
    symbol: "BTCUSDT",
    timeframe: "5m",
    sourceType: "user_offline",
    exportedAt: "2025-01-01T00:00:00.000Z"
  }));
  return { csvPath, metadataPath, outputDir };
}

test("synthetic e2e pipeline is capped at L3 or below", () => {
  const output = runSyntheticPipeline({
    datasetMode: "synthetic",
    datasetPath: "trend_up_5m",
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum@phase5",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    runLabel: "synthetic_phase5",
    outputDir: mkdtempSync(join(tmpdir(), "hermes-e2e-synth-"))
  });
  assert.equal(validatePipelineOutput(output), true);
  assert.notEqual(output.promotionLevel, "L5_PAPER_CANDIDATE");
});

test("synthetic e2e pipeline writes report artifact path", () => {
  const output = runSyntheticPipeline({
    datasetMode: "synthetic",
    datasetPath: "range_5m",
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum@phase5",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    runLabel: "synthetic_range_phase5",
    outputDir: mkdtempSync(join(tmpdir(), "hermes-e2e-synth-"))
  });
  assert.equal(existsSync(output.paths.report!), true);
  assert.match(summarizePipelineResult(output), /synthetic_range_phase5/);
});

test("user offline e2e pipeline delegates full first dataset trial", () => {
  const fixture = writeOfflineFixture();
  const output = runUserOfflinePipeline({
    datasetMode: "user_offline",
    datasetPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum@phase5",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    runLabel: "offline_phase5",
    outputDir: fixture.outputDir
  });
  assert.equal(validatePipelineOutput(output), true);
  assert.equal(existsSync(output.paths.markdown!), true);
  assert.equal(existsSync(output.paths.json!), true);
});

test("user offline e2e pipeline records needs more data for short fixture", () => {
  const fixture = writeOfflineFixture();
  const output = runUserOfflinePipeline({
    datasetMode: "user_offline",
    datasetPath: fixture.csvPath,
    metadataPath: fixture.metadataPath,
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum@phase5",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    runLabel: "offline_short_phase5",
    outputDir: fixture.outputDir
  });
  assert.equal(output.verdict, "needs_more_data");
  assert.ok(output.warnings.includes("insufficient_history"));
});

test("pipeline summary is deterministic enough for audit display", () => {
  const output = runSyntheticPipeline({
    datasetMode: "synthetic",
    datasetPath: "trend_down_15m",
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum@phase5",
    parameterSet: { adx: 20 },
    costScenario: "normal_exchange_cost",
    runLabel: "synthetic_down_phase5",
    outputDir: mkdtempSync(join(tmpdir(), "hermes-e2e-synth-"))
  });
  assert.match(summarizePipelineResult(output), /^synthetic_down_phase5:/);
});
