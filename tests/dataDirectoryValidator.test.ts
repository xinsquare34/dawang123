import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ensureResearchDirectories, summarizeDataDirectoryStatus, validateDataDirectories } from "../src/lib/dataDirectoryValidator.ts";

test("data directory validator reports missing directories", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-dirs-"));
  const report = validateDataDirectories(root);
  assert.equal(report.verdict, "warning");
  assert.ok(report.missingDirectories.length > 0);
});

test("ensure research directories creates all required folders", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-dirs-"));
  const report = ensureResearchDirectories(root);
  assert.equal(report.verdict, "pass");
  assert.equal(report.userOfflineDirExists, true);
  assert.equal(existsSync(join(root, "data/research/paper_replays")), true);
});

test("data directory report exposes strategy lab run folder status", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-dirs-"));
  ensureResearchDirectories(root);
  const report = validateDataDirectories(root);
  assert.equal(report.strategyLabRunsDirExists, true);
});

test("data directory report exposes artifact folder status", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-dirs-"));
  ensureResearchDirectories(root);
  const report = validateDataDirectories(root);
  assert.equal(report.artifactsDirExists, true);
});

test("data directory summary is explicit", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-dirs-"));
  const report = validateDataDirectories(root);
  assert.match(summarizeDataDirectoryStatus(report), /missing=/);
});
