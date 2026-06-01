import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureKlineWorkspace, getKlineWorkspacePaths, preventLargeDataOutsideWorkspace, summarizeKlineWorkspace, validateKlineWorkspace, workspaceBasename } from "../src/lib/klineWorkspace.ts";

test("kline workspace keeps required Chinese folder name", () => {
  assert.equal(workspaceBasename(), "k线数据分析");
});

test("kline workspace validation warns before creation", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-ws-"));
  assert.equal(validateKlineWorkspace(root).verdict, "warning");
});

test("kline workspace ensure creates required directories", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-ws-"));
  const report = ensureKlineWorkspace(root);
  assert.equal(report.verdict, "pass");
  assert.equal(existsSync(getKlineWorkspacePaths(root).normalizedDir), true);
});

test("kline workspace summary is explicit", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-ws-"));
  assert.match(summarizeKlineWorkspace(ensureKlineWorkspace(root)), /workspace ready/);
});

test("kline workspace detects large data outside workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-ws-"));
  writeFileSync(join(root, "bad.csv"), Buffer.alloc(64));
  const report = preventLargeDataOutsideWorkspace(root, 10);
  assert.equal(report.pass, false);
});

test("kline workspace allows large data inside workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-ws-"));
  const ws = ensureKlineWorkspace(root).workspace;
  writeFileSync(join(ws.rawDownloadsDir, "big.csv"), Buffer.alloc(64));
  assert.equal(preventLargeDataOutsideWorkspace(root, 10).pass, true);
});
