import test from "node:test";
import assert from "node:assert/strict";
import type { UserOfflineIntakeReport } from "../src/lib/userOfflineDataIntake.ts";
import { scoreRealDataReadiness } from "../src/lib/realDataReadiness.ts";

function intake(overrides: Partial<UserOfflineIntakeReport> = {}): UserOfflineIntakeReport {
  return {
    csvExists: true,
    metaExists: true,
    csvPath: "data/user_offline/BTCUSDT_5m_user_offline.csv",
    metaPath: "data/user_offline/BTCUSDT_5m_user_offline.meta.json",
    filename: "BTCUSDT_5m_user_offline.csv",
    meta: { sourceLabel: "user_offline_export", exchangeLabel: "user_exchange", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline" },
    contractVerdict: "pass",
    dataQualityVerdict: "pass",
    rowCount: 6000,
    warnings: [],
    blockingReasons: [],
    readyForTrial: true,
    ...overrides
  };
}

test("real data readiness marks complete offline input ready", () => {
  const score = scoreRealDataReadiness({ intake: intake(), integrity: { expectedIntervalMs: 300000, detectedIntervalMs: 300000, gapCount: 0, duplicateTimestampCount: 0, outOfOrderCount: 0, timezoneAssumption: "UTC", startTime: 1, endTime: 2, rowCount: 6000, coverageDuration: 1, gapExamples: [], verdict: "pass" } });
  assert.equal(score.totalScore, 100);
  assert.equal(score.verdict, "ready_for_trial");
});

test("real data readiness requires meta json", () => {
  const score = scoreRealDataReadiness({ intake: intake({ metaExists: false, meta: null, blockingReasons: ["meta_json_required"] }) });
  assert.equal(score.verdict, "not_ready");
  assert.ok(score.blockingReasons.includes("meta_json_required"));
});

test("real data readiness allows limited trial for short history", () => {
  const score = scoreRealDataReadiness({ intake: intake({ rowCount: 1200, contractVerdict: "insufficient_history", warnings: ["insufficient_history"] }) });
  assert.equal(score.verdict, "limited_trial");
  assert.ok(score.warnings.includes("limited_history_row_count"));
});

test("real data readiness blocks sensitive metadata", () => {
  const score = scoreRealDataReadiness({ intake: intake({ blockingReasons: ["metadata_contains_forbidden_sensitive_key"] }) });
  assert.equal(score.verdict, "not_ready");
  assert.ok(score.blockingReasons.includes("sensitive_metadata_blocked"));
});

test("real data readiness downgrades low quality data", () => {
  const score = scoreRealDataReadiness({ intake: intake({ dataQualityVerdict: "reject", rowCount: 1200 }) });
  assert.equal(score.verdict, "limited_trial");
  assert.equal(score.qualityScore, 0);
});
