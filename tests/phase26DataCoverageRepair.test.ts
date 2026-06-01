import test from "node:test";
import assert from "node:assert/strict";
import { buildPhase26DataCoverageRepairReport, generatePhase26DataCoverageDossier, writePhase26DataCoverageRepairArtifacts } from "../src/lib/phase26DataCoverageRepair.ts";

test("phase26 report targets BTC ETH 15m", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03", "2026-04"] });
  assert.deepEqual(report.target.symbols, ["BTCUSDT", "ETHUSDT"]);
  assert.equal(report.target.primaryTimeframe, "15m");
});

test("phase26 report keeps 5m diagnostic only", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03"] });
  assert.deepEqual(report.target.diagnosticTimeframes, ["5m"]);
});

test("phase26 report uses kline workspace", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03"] });
  assert.equal(report.workspaceRoot, "k线数据分析");
});

test("phase26 report builds missing cell list", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["1999-01"] });
  assert.ok(report.missingPrimaryCells.length >= 2);
});

test("phase26 report creates download commands for missing months", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["1999-01"] });
  assert.ok(report.downloadCommands.every((item) => item.command.includes("download-public-binance-klines.mjs")));
});

test("phase26 report creates batch command", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["1999-01"] });
  assert.ok(report.batchDownloadCommand.includes("download-public-binance-klines-batch.mjs"));
});

test("phase26 report exposes normalization command", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03"] });
  assert.ok(report.normalizationCommand.includes("normalize-public-kline-batch.mjs"));
});

test("phase26 dossier contains no live execution notice", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03"] });
  assert.ok(generatePhase26DataCoverageDossier(report).includes("No Live Execution"));
});

test("phase26 writer saves artifacts", () => {
  const report = writePhase26DataCoverageRepairArtifacts(buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03", "2026-04"] }));
  assert.equal(report.noLiveExecution, true);
});

test("phase26 ready flag is boolean", () => {
  const report = buildPhase26DataCoverageRepairReport({ targetMonths: ["2026-03", "2026-04"] });
  assert.equal(typeof report.dataReadyForV41Replay, "boolean");
});
