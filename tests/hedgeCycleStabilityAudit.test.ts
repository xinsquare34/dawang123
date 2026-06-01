import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildHedgeCycleStabilityAudit, writeHedgeCycleStabilityAudit } from "../src/lib/hedgeCycleStabilityAudit.ts";

function root(expectancy = 1) {
  const dir = mkdtempSync(join(tmpdir(), "stability-"));
  mkdirSync(join(dir, "replay_summaries"), { recursive: true });
  for (const tf of ["5m", "15m"]) writeFileSync(join(dir, "replay_summaries", `BTC_${tf}_summary.json`), JSON.stringify({ replayId: `r_${tf}`, symbol: "BTCUSDT", timeframe: tf, replayResult: { combinedDrawdown: 1, hedgeCycleMetrics: { hedgeCycleExpectancyNet: expectancy, hedgeCycleProfitFactorNet: expectancy > 0 ? 1.2 : 0.8 }, dualAccountRebateAudit: { dependencyLevel: "low" } }, mismatchArtifact: { verdict: "pass" }, exposureArtifact: { verdict: "pass" } }));
  return dir;
}

test("hedge cycle stability reads replay summaries", () => {
  assert.equal(buildHedgeCycleStabilityAudit(root()).datasetCount, 2);
});

test("hedge cycle stability rejects negative majority", () => {
  assert.equal(buildHedgeCycleStabilityAudit(root(-1)).verdict, "reject");
});

test("hedge cycle stability scores positive datasets", () => {
  assert.ok(buildHedgeCycleStabilityAudit(root()).stabilityScore > 50);
});

test("hedge cycle stability needs more data when empty", () => {
  assert.equal(buildHedgeCycleStabilityAudit(mkdtempSync(join(tmpdir(), "empty-stability-"))).verdict, "needs_more_data");
});

test("hedge cycle stability writes reports", () => {
  const dir = root();
  assert.equal(writeHedgeCycleStabilityAudit(buildHedgeCycleStabilityAudit(dir), join(dir, "out.json"), join(dir, "out.md")).datasetCount, 2);
});
