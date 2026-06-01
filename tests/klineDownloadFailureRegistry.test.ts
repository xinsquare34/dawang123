import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildKlineDownloadFailureRegistry, classifyDownloadError, createKlineDownloadFailure, loadKlineDownloadFailureRegistry, saveKlineDownloadFailureRegistry } from "../src/lib/klineDownloadFailureRegistry.ts";

test("download failure registry classifies network failures", () => {
  assert.equal(classifyDownloadError("fetch failed"), "network");
});

test("download failure registry classifies http failures", () => {
  assert.equal(classifyDownloadError("download_failed:404"), "http");
});

test("download failure registry creates actionable failure", () => {
  const failure = createKlineDownloadFailure({ sourceId: "binance_public_data", symbol: "BTCUSDT", interval: "5m", month: "2026-03", attemptedUrl: "u", errorMessage: "fetch failed", retryCount: 2, finalStatus: "failed" });
  assert.match(failure.failureId, /BTCUSDT/);
  assert.equal(failure.finalStatus, "failed");
});

test("download failure registry summarizes failures", () => {
  const registry = buildKlineDownloadFailureRegistry([
    createKlineDownloadFailure({ sourceId: "binance_public_data", symbol: "BTCUSDT", interval: "5m", month: "2026-03", attemptedUrl: "u", errorMessage: "fetch failed", retryCount: 0, finalStatus: "failed" })
  ]);
  assert.equal(registry.failureCount, 1);
  assert.ok(registry.warnings.length > 0);
});

test("download failure registry saves and loads from kline workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-failure-registry-"));
  const registry = buildKlineDownloadFailureRegistry([]);
  saveKlineDownloadFailureRegistry(registry, root);
  assert.equal(loadKlineDownloadFailureRegistry(root)?.failureCount, 0);
});
