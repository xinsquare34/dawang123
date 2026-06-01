import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertPublicOnlyDownloader, classifyDownloaderRisk, scanDownloaderSource } from "../src/lib/publicDownloaderSafety.ts";

test("public downloader safety passes harmless source", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-downloader-safety-"));
  const file = join(dir, "downloader.ts");
  writeFileSync(file, "export const url = 'https://data.binance.vision/file.zip';");
  assert.equal(scanDownloaderSource(file).verdict, "pass");
});

test("public downloader safety detects credential-like text", () => {
  const report = classifyDownloaderRisk("const x = 'apiKey';");
  assert.ok(report.forbiddenMatches.includes("apiKey"));
});

test("public downloader safety blocks implementation risk", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-downloader-safety-"));
  const file = join(dir, "downloader.ts");
  writeFileSync(file, "function run(){ return privateClient.createOrder(); }");
  assert.equal(scanDownloaderSource(file).verdict, "blocked");
});

test("public downloader safety treats docs as warning not block", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-downloader-safety-"));
  const docs = join(dir, "docs");
  mkdirSync(docs);
  const file = join(docs, "README.md");
  writeFileSync(file, "Forbidden: apiKey and createOrder");
  assert.equal(scanDownloaderSource(file).verdict, "warning");
});

test("public downloader safety assertion throws on implementation risk", () => {
  const dir = mkdtempSync(join(tmpdir(), "hermes-downloader-safety-"));
  const file = join(dir, "downloader.ts");
  writeFileSync(file, "const x = account.private.createOrder");
  assert.throws(() => assertPublicOnlyDownloader(file), /public_downloader_safety_blocked/);
});
