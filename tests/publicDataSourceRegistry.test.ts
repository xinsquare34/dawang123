import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PUBLIC_DATA_SOURCES, listAllowedPublicDataSources, registerPublicDataSource, rejectDataSource, validateDataSourceForHermes } from "../src/lib/publicDataSourceRegistry.ts";

test("public source registry includes official Binance public data", () => {
  assert.equal(DEFAULT_PUBLIC_DATA_SOURCES[0]?.sourceId, "binance_public_data");
  assert.equal(validateDataSourceForHermes(DEFAULT_PUBLIC_DATA_SOURCES[0]!).verdict, "pass");
});

test("public source registry lists allowed active sources", () => {
  assert.equal(listAllowedPublicDataSources().length, 1);
});

test("public source registry rejects login-required source", () => {
  const source = { ...DEFAULT_PUBLIC_DATA_SOURCES[0]!, sourceId: "bad", requiresLogin: true };
  assert.equal(validateDataSourceForHermes(source).verdict, "rejected");
});

test("public source registry rejects key-required source", () => {
  const source = { ...DEFAULT_PUBLIC_DATA_SOURCES[0]!, sourceId: "bad", requiresApiKey: true };
  assert.equal(validateDataSourceForHermes(source).verdict, "rejected");
});

test("public source registry can register and reject sources", () => {
  const source = { ...DEFAULT_PUBLIC_DATA_SOURCES[0]!, sourceId: "copy" };
  const registered = registerPublicDataSource([], source);
  assert.equal(registered.length, 1);
  assert.equal(rejectDataSource(registered, "copy", "risk")[0]?.status, "rejected");
});
