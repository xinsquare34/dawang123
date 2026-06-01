import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertKlineFilesInsideWorkspace, buildKlineIsolationReport, classifyKlineFileLocation, scanLargeKlineFilesOutsideWorkspace } from "../src/lib/klineDataIsolationPolicy.ts";
import { ensureKlineWorkspace } from "../src/lib/klineWorkspace.ts";

test("kline isolation classifies workspace files as inside", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-iso-"));
  const ws = ensureKlineWorkspace(root).workspace;
  assert.equal(classifyKlineFileLocation({ projectRoot: root, filePath: join(ws.rawDownloadsDir, "a.zip"), sizeBytes: 20 }), "inside_kline_workspace");
});

test("kline isolation allows small pointer files", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-iso-"));
  assert.equal(classifyKlineFileLocation({ projectRoot: root, filePath: join(root, "data/user_offline/pointer.csv"), sizeBytes: 10 }), "allowed_small_pointer");
});

test("kline isolation blocks large files outside workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-iso-"));
  writeFileSync(join(root, "large.zip"), Buffer.alloc(128));
  const findings = scanLargeKlineFilesOutsideWorkspace(root, 10);
  assert.equal(findings[0]?.classification, "outside_workspace_blocked");
});

test("kline isolation report passes clean workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-iso-"));
  ensureKlineWorkspace(root);
  assert.equal(buildKlineIsolationReport(root, 10).verdict, "pass");
});

test("kline isolation assertion throws on blocked file", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-kline-iso-"));
  writeFileSync(join(root, "large.csv"), Buffer.alloc(128));
  assert.throws(() => assertKlineFilesInsideWorkspace(root, 10), /large_kline_file_outside_workspace/);
});
