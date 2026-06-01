import test from "node:test";
import assert from "node:assert/strict";
import { generateUserOfflineMetaTemplate, inferSymbolTimeframeFromFilename, validateGeneratedMetaTemplate } from "../src/lib/metaTemplateGenerator.ts";

test("meta template infers symbol and timeframe from filename", () => {
  const inferred = inferSymbolTimeframeFromFilename("BTCUSDT_5m_2024_2025_user_offline.csv");
  assert.equal(inferred.symbol, "BTCUSDT");
  assert.equal(inferred.timeframe, "5m");
});

test("meta template generator fills safe defaults", () => {
  const generated = generateUserOfflineMetaTemplate({ csvFilename: "ETHUSDT_15m_user_offline.csv" });
  assert.equal(generated.metadata.sourceType, "user_offline");
  assert.equal(generated.metadata.sourceLabel, "user_offline_export");
  assert.equal(generated.metadata.timezone, "UTC");
  assert.equal(generated.readyToWrite, true);
});

test("meta template validation requires symbol and timeframe", () => {
  const validation = validateGeneratedMetaTemplate({ sourceLabel: "x", exchangeLabel: "y", sourceType: "user_offline", exportedAt: "now", timezone: "UTC" });
  assert.equal(validation.valid, false);
  assert.ok(validation.missingFields.includes("symbol"));
  assert.ok(validation.missingFields.includes("timeframe"));
});

test("meta template validation detects forbidden sensitive keys", () => {
  const validation = validateGeneratedMetaTemplate({ sourceLabel: "x", exchangeLabel: "y", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline", exportedAt: "now", timezone: "UTC", apiKey: "blocked" });
  assert.equal(validation.valid, false);
  assert.ok(validation.warnings.includes("metadata_contains_forbidden_sensitive_key"));
});

test("meta template generator keeps placeholder exchange review warning", () => {
  const generated = generateUserOfflineMetaTemplate({ csvFilename: "SOLUSDT_5m.csv", symbol: "SOLUSDT", timeframe: "5m" });
  assert.ok(generated.warnings.includes("exchange_label_placeholder_requires_user_review"));
  assert.equal(generated.readyToWrite, true);
});
