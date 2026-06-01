import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildDualAccountReplayIndex, writeDualAccountReplayIndex } from "../src/lib/dualAccountReplayIndex.ts";

function root() {
  const dir = mkdtempSync(join(tmpdir(), "dual-index-"));
  mkdirSync(join(dir, "replay_summaries"), { recursive: true });
  writeFileSync(join(dir, "replay_summaries", "r_summary.json"), JSON.stringify({ replayId: "r", symbol: "BTCUSDT", timeframe: "5m", journalArtifact: {}, equityArtifact: {}, exposureArtifact: {}, mismatchArtifact: {} }));
  return dir;
}

test("dual replay index counts summaries", () => {
  assert.equal(buildDualAccountReplayIndex(root()).replayCount, 1);
});

test("dual replay index groups by symbol", () => {
  assert.equal(buildDualAccountReplayIndex(root()).bySymbol.BTCUSDT, 1);
});

test("dual replay index warns when empty", () => {
  assert.equal(buildDualAccountReplayIndex(mkdtempSync(join(tmpdir(), "dual-index-empty-"))).verdict, "warning");
});

test("dual replay index can be written", () => {
  const dir = root();
  const out = join(dir, "index.json");
  writeDualAccountReplayIndex(buildDualAccountReplayIndex(dir), out);
  assert.equal(buildDualAccountReplayIndex(dir).replayCount, 1);
});

test("dual replay index detects missing linked artifact", () => {
  const dir = mkdtempSync(join(tmpdir(), "dual-index-"));
  mkdirSync(join(dir, "replay_summaries"), { recursive: true });
  writeFileSync(join(dir, "replay_summaries", "r_summary.json"), JSON.stringify({ replayId: "r", symbol: "BTCUSDT", timeframe: "5m", journalArtifact: { path: join(dir, "missing.json") } }));
  assert.equal(buildDualAccountReplayIndex(dir).verdict, "blocked");
});
