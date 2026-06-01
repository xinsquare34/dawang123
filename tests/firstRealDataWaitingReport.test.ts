import test from "node:test";
import assert from "node:assert/strict";
import { buildFirstRealDataWaitingReport, generateFirstRealDataWaitingReportJson, generateFirstRealDataWaitingReportMarkdown } from "../src/lib/firstRealDataWaitingReport.ts";

test("waiting report includes expected CSV and metadata paths", () => {
  const report = buildFirstRealDataWaitingReport();
  assert.ok(report.expectedFiles.some((file) => file.endsWith(".csv")));
  assert.ok(report.expectedFiles.some((file) => file.endsWith(".meta.json")));
});

test("waiting report markdown includes no live execution notice", () => {
  assert.match(generateFirstRealDataWaitingReportMarkdown(buildFirstRealDataWaitingReport()), /No Live Execution/);
});

test("waiting report JSON serializes commands", () => {
  const parsed = JSON.parse(generateFirstRealDataWaitingReportJson(buildFirstRealDataWaitingReport())) as { commandsToRunSingleLab: string[] };
  assert.ok((parsed.commandsToRunSingleLab[0] ?? "").includes("run-single-strategy-lab"));
});

test("waiting report warns synthetic is not real evidence", () => {
  assert.ok(buildFirstRealDataWaitingReport().warnings.includes("synthetic_data_must_not_be_used_as_real_offline_evidence"));
});

test("waiting report exposes required columns", () => {
  assert.deepEqual(buildFirstRealDataWaitingReport().requiredColumns, ["timestamp", "open", "high", "low", "close", "volume"]);
});
