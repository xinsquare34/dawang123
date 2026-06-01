import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertReadyForBatchStrategyLab, assertReadyForSingleStrategyLab, buildRealDataActivationChecklist, summarizeActivationChecklist } from "../src/lib/realDataActivationChecklist.ts";

function addFixture(dir: string, rows = 80): { csv: string; meta: string } {
  const csv = join(dir, "BTCUSDT_5m_user_offline.csv");
  const meta = join(dir, "BTCUSDT_5m_user_offline.meta.json");
  const lines = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < rows; index += 1) lines.push(`${1_700_000_000_000 + index * 300000},100,101,99,100.5,1000`);
  writeFileSync(csv, lines.join("\n"));
  writeFileSync(meta, JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" }));
  return { csv, meta };
}

test("activation checklist blocks missing CSV/meta", () => {
  const report = buildRealDataActivationChecklist({ userOfflineDir: mkdtempSync(join(tmpdir(), "hermes-activation-")) });
  assert.equal(report.readyForSingleRun, false);
  assert.ok(report.blockingReasons.includes("csv_missing"));
});

test("activation checklist recognizes ready local pair", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-activation-"));
  const fixture = addFixture(dir);
  const report = buildRealDataActivationChecklist({ csvPath: fixture.csv, metaPath: fixture.meta, userOfflineDir: dir, safetyAuditPass: true, researchAuditPass: true });
  assert.equal(report.hasCsv, true);
  assert.equal(report.hasMeta, true);
  assert.equal(report.readyForSingleRun, true);
});

test("activation checklist summary includes score", () => {
  const report = buildRealDataActivationChecklist({ userOfflineDir: mkdtempSync(join(tmpdir(), "hermes-activation-")) });
  assert.match(summarizeActivationChecklist(report), /score=/);
});

test("activation checklist assert single throws when not ready", () => {
  assert.throws(() => assertReadyForSingleStrategyLab(buildRealDataActivationChecklist()), /single_strategy_lab_not_ready/);
});

test("activation checklist assert batch passes for ready catalog", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-activation-"));
  const fixture = addFixture(dir);
  const report = buildRealDataActivationChecklist({ csvPath: fixture.csv, metaPath: fixture.meta, userOfflineDir: dir });
  assert.doesNotThrow(() => assertReadyForBatchStrategyLab(report));
});
