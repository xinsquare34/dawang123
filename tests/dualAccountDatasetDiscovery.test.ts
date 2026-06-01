import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { discoverDualAccountReplayDatasets } from "../src/lib/dualAccountDatasetDiscovery.ts";

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "dual-discovery-"));
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), "timestamp,open,high,low,close,volume\n1,1,1,1,1,1\n2,1,1,1,1,1\n");
  writeFileSync(join(dir, "BTCUSDT_5m.meta.json"), JSON.stringify({ sourceType: "user_offline", sourceLabel: "public_binance_klines", symbol: "BTCUSDT", timeframe: "5m" }));
  return dir;
}

test("dual account discovery finds normalized user offline pair", () => {
  assert.equal(discoverDualAccountReplayDatasets(fixture()).datasetCount, 1);
});

test("dual account discovery marks clean pair ready even with limited rows warning", () => {
  assert.equal(discoverDualAccountReplayDatasets(fixture()).readyCount, 1);
});

test("dual account discovery reports missing required datasets", () => {
  assert.ok(discoverDualAccountReplayDatasets(fixture()).missingRequiredDatasets.includes("ETHUSDT:15m"));
});

test("dual account discovery blocks missing meta", () => {
  const dir = mkdtempSync(join(tmpdir(), "dual-discovery-"));
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), "timestamp,open,high,low,close,volume\n1,1,1,1,1,1\n");
  assert.equal(discoverDualAccountReplayDatasets(dir).blockedDatasets.length, 1);
});

test("dual account discovery warns when input dir missing", () => {
  assert.equal(discoverDualAccountReplayDatasets(join(tmpdir(), "missing-dual-dir")).readyCount, 0);
});
