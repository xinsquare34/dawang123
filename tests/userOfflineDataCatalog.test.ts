import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildUserOfflineDataCatalog, detectDuplicateDatasets, filterCatalogReadyForTrial, groupCatalogBySymbol, groupCatalogByTimeframe } from "../src/lib/userOfflineDataCatalog.ts";

function csv(rows = 20, start = 1700000000000, interval = 300000): string {
  const lines = ["timestamp,open,high,low,close,volume"];
  for (let index = 0; index < rows; index += 1) {
    const price = 100 + index * 0.1;
    lines.push(`${start + index * interval},${price},${price + 1},${price - 1},${price + 0.2},100`);
  }
  return lines.join("\n");
}

function meta(symbol = "BTCUSDT", timeframe = "5m"): string {
  return JSON.stringify({ sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", symbol, timeframe, sourceType: "user_offline" });
}

test("user offline catalog scans paired datasets", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-catalog-"));
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), csv());
  writeFileSync(join(dir, "BTCUSDT_5m.meta.json"), meta());
  const catalog = buildUserOfflineDataCatalog(dir);
  assert.equal(catalog.candidateCount, 1);
  assert.equal(catalog.datasets[0]?.symbol, "BTCUSDT");
});

test("user offline catalog filters ready or limited trial datasets", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-catalog-"));
  writeFileSync(join(dir, "ETHUSDT_15m.csv"), csv(400, 1700000000000, 900000));
  writeFileSync(join(dir, "ETHUSDT_15m.meta.json"), meta("ETHUSDT", "15m"));
  const catalog = buildUserOfflineDataCatalog(dir);
  assert.equal(filterCatalogReadyForTrial(catalog).length, 1);
  assert.equal(catalog.limitedTrialCount, 1);
});

test("user offline catalog groups by symbol and timeframe", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-catalog-"));
  writeFileSync(join(dir, "SOLUSDT_5m.csv"), csv());
  writeFileSync(join(dir, "SOLUSDT_5m.meta.json"), meta("SOLUSDT", "5m"));
  const catalog = buildUserOfflineDataCatalog(dir);
  assert.equal(groupCatalogBySymbol(catalog).SOLUSDT?.length, 1);
  assert.equal(groupCatalogByTimeframe(catalog)["5m"]?.length, 1);
});

test("user offline catalog blocks missing metadata", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-catalog-"));
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), csv());
  const catalog = buildUserOfflineDataCatalog(dir);
  assert.equal(catalog.blockedCount, 1);
  assert.equal(catalog.datasets[0]?.readyForTrial, false);
});

test("user offline catalog detects duplicate datasets", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-catalog-"));
  const content = csv();
  writeFileSync(join(dir, "BTCUSDT_5m_a.csv"), content);
  writeFileSync(join(dir, "BTCUSDT_5m_a.meta.json"), meta());
  writeFileSync(join(dir, "BTCUSDT_5m_b.csv"), content);
  writeFileSync(join(dir, "BTCUSDT_5m_b.meta.json"), meta());
  const catalog = buildUserOfflineDataCatalog(dir);
  assert.ok(detectDuplicateDatasets(catalog).some((warning) => warning.includes("duplicate_dataset")));
});

test("user offline catalog can persist catalog JSON", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-catalog-"));
  const out = join(dir, "catalog.json");
  writeFileSync(join(dir, "BTCUSDT_5m.csv"), csv());
  writeFileSync(join(dir, "BTCUSDT_5m.meta.json"), meta());
  buildUserOfflineDataCatalog(dir, out);
  const persisted = JSON.parse(readFileSync(out, "utf8")) as { candidateCount: number };
  assert.equal(persisted.candidateCount, 1);
});
