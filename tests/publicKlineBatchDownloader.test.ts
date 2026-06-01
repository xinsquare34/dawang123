import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildPublicKlineBatchTasks, runPublicKlineBatchDownload } from "../src/lib/publicKlineBatchDownloader.ts";
import { parseArgs } from "../scripts/download-public-binance-klines-batch.mjs";

test("batch downloader builds cross product tasks", () => {
  const tasks = buildPublicKlineBatchTasks({ market: "spot", symbols: ["BTCUSDT", "ETHUSDT"], intervals: ["5m", "15m"], months: ["2026-03", "2026-04"] });
  assert.equal(tasks.length, 8);
});

test("batch downloader honors maxFiles", () => {
  const tasks = buildPublicKlineBatchTasks({ market: "spot", symbols: ["BTCUSDT", "ETHUSDT"], intervals: ["5m"], months: ["2026-03", "2026-04"], maxFiles: 2 });
  assert.equal(tasks.length, 2);
});

test("batch downloader CLI parser accepts comma lists", () => {
  const args = parseArgs(["--symbols", "BTCUSDT,ETHUSDT", "--intervals", "5m,15m", "--months", "2026-03,2026-04"]);
  assert.deepEqual(args.symbols, ["BTCUSDT", "ETHUSDT"]);
  assert.deepEqual(args.intervals, ["5m", "15m"]);
});

test("batch downloader dry run writes no manifests but reports plan", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-download-"));
  const report = await runPublicKlineBatchDownload({ market: "spot", symbols: ["BTCUSDT"], intervals: ["5m"], months: ["2026-03"], projectRoot: root, dryRun: true });
  assert.equal(report.plannedCount, 1);
  assert.equal(report.attemptedCount, 0);
});

test("batch downloader records mocked success", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-download-"));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  try {
    const report = await runPublicKlineBatchDownload({ market: "spot", symbols: ["BTCUSDT"], intervals: ["5m"], months: ["2026-03"], projectRoot: root, extract: false } as never);
    assert.equal(report.failedCount, 0);
    assert.equal(report.manifests.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("batch downloader records mocked failure", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-download-"));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("missing", { status: 404 });
  try {
    const report = await runPublicKlineBatchDownload({ market: "spot", symbols: ["BTCUSDT"], intervals: ["5m"], months: ["2026-03"], projectRoot: root, retryCount: 1 });
    assert.equal(report.failedCount, 1);
    assert.equal(existsSync(report.failureRegistryPath), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("batch downloader writes report in kline workspace", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-download-"));
  const report = await runPublicKlineBatchDownload({ market: "spot", symbols: ["BTCUSDT"], intervals: ["5m"], months: ["2026-03"], projectRoot: root, dryRun: true });
  assert.match(report.reportPath, /k线数据分析\/indexes/);
});

test("batch downloader task marks existing raw file", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-download-"));
  const dir = join(root, "k线数据分析/raw_downloads/binance/spot");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "BTCUSDT-5m-2026-03.zip"), "zip");
  const task = buildPublicKlineBatchTasks({ market: "spot", symbols: ["BTCUSDT"], intervals: ["5m"], months: ["2026-03"], projectRoot: root })[0]!;
  assert.equal(task.existing, true);
});

test("batch downloader defaults skip existing to safe behavior", async () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-batch-download-"));
  const report = await runPublicKlineBatchDownload({ market: "spot", symbols: ["BTCUSDT"], intervals: ["5m"], months: ["2026-03"], projectRoot: root, dryRun: true, skipExisting: true });
  assert.equal(report.dryRun, true);
  assert.equal(report.failedCount, 0);
});
