import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureKlineWorkspace } from "../src/lib/klineWorkspace.ts";
import { buildKlineWorkspaceIndex, saveKlineWorkspaceIndex } from "../src/lib/klineWorkspaceIndex.ts";

function seed(root: string) {
  const ws = ensureKlineWorkspace(root).workspace;
  writeFileSync(join(ws.rawDownloadsDir, "a.zip"), "zip");
  writeFileSync(join(ws.normalizedDir, "a.csv"), "timestamp,open,high,low,close,volume\n1,1,1,1,1,1\n");
  writeFileSync(join(ws.normalizedDir, "a.meta.json"), "{}");
  writeFileSync(join(ws.qualityReportsDir, "q.json"), "{}");
  writeFileSync(join(ws.candidateRankingsDir, "c.json"), "{}");
  writeFileSync(join(ws.matrixResultsDir, "m.json"), "{}");
  mkdirSync(join(ws.paperReplaysDir, "r"), { recursive: true });
  writeFileSync(join(ws.paperReplaysDir, "r", "summary.json"), "{}");
  writeFileSync(join(ws.dossiersDir, "d.md"), "# dossier");
}

test("kline workspace index counts artifacts", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-index-"));
  seed(root);
  const index = buildKlineWorkspaceIndex(root);
  assert.equal(index.rawDownloadCount, 1);
  assert.equal(index.normalizedDatasetCount, 1);
});

test("kline workspace index reports latest dataset", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-index-"));
  seed(root);
  assert.ok(buildKlineWorkspaceIndex(root).latestDataset?.endsWith("a.csv"));
});

test("kline workspace index warns when empty", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-index-"));
  ensureKlineWorkspace(root);
  assert.equal(buildKlineWorkspaceIndex(root).status, "waiting");
});

test("kline workspace index saves to indexes", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-index-"));
  seed(root);
  const path = saveKlineWorkspaceIndex(buildKlineWorkspaceIndex(root), root);
  assert.equal(existsSync(path), true);
});

test("kline workspace index counts paper replay summaries", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-index-"));
  seed(root);
  assert.equal(buildKlineWorkspaceIndex(root).paperReplayCount, 1);
});

test("kline workspace index tracks matrix results", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-ws-index-"));
  seed(root);
  assert.equal(buildKlineWorkspaceIndex(root).matrixResultCount, 1);
});
