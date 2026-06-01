import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildHedgeCycleRegimeAudit, writeHedgeCycleRegimeAudit } from "../src/lib/hedgeCycleRegimeAudit.ts";

const stability = { generatedAt: "", datasetCount: 2, negativeExpectancyCount: 0, lowProfitFactorCount: 0, highRebateDependencyCount: 0, highMismatchRiskCount: 0, stabilityScore: 90, verdict: "pass" as const, reasons: [], datasets: [] };

test("hedge cycle regime audit passes stable result", () => {
  assert.equal(buildHedgeCycleRegimeAudit(stability).verdict, "pass");
});

test("hedge cycle regime audit blocks failed breakout when stability rejects", () => {
  assert.ok(buildHedgeCycleRegimeAudit({ ...stability, verdict: "reject" }).blockedRegimes.includes("failed_breakout"));
});

test("hedge cycle regime audit needs data", () => {
  assert.equal(buildHedgeCycleRegimeAudit({ ...stability, datasetCount: 0 }).verdict, "needs_more_data");
});

test("hedge cycle regime audit includes required regimes", () => {
  assert.ok(buildHedgeCycleRegimeAudit(stability).regimes.includes("low_liquidity_proxy"));
});

test("hedge cycle regime audit writes report", () => {
  const dir = mkdtempSync(join(tmpdir(), "regime-"));
  assert.equal(writeHedgeCycleRegimeAudit(buildHedgeCycleRegimeAudit(stability), join(dir, "r.json"), join(dir, "r.md")).verdict, "pass");
});
