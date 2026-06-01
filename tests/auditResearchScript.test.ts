import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeArtifactHash } from "../src/lib/artifactStore.ts";
import { runResearchAudit } from "../src/lib/auditResearch.ts";

function tempResearchRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "hermes-audit-research-"));
  mkdirSync(join(root, "reports"), { recursive: true });
  return root;
}

test("research audit warns when no real offline data has been provided", () => {
  const report = runResearchAudit({ root: join(mkdtempSync(join(tmpdir(), "hermes-audit-empty-")), "missing_research_root"), userOfflineRoot: join(mkdtempSync(join(tmpdir(), "hermes-no-offline-")), "missing_user_offline") });
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.includes("user_offline_directory_missing") || report.warnings.includes("legacy_user_offline_missing_info"));
});

test("research audit blocks synthetic dataset promoted above L3", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "datasets.json"), JSON.stringify({
    manifests: [{ datasetId: "synthetic_bad", sourceType: "synthetic", promotionCap: "L5_PAPER_CANDIDATE", provenanceStatus: "valid" }]
  }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("synthetic_promoted_too_high")));
});

test("research audit blocks artifact hash mismatch", () => {
  const root = tempResearchRoot();
  const artifactPath = join(root, "reports", "report.md");
  writeFileSync(artifactPath, "original");
  writeFileSync(join(root, "artifacts_manifest.json"), JSON.stringify({
    artifacts: [{ artifactId: "artifact_1", path: artifactPath, sha256: computeArtifactHash("different") }]
  }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("artifact_hash_mismatch")));
});

test("research audit warns on missing artifact", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "artifacts_manifest.json"), JSON.stringify({
    artifacts: [{ artifactId: "artifact_missing", path: join(root, "reports", "missing.md"), sha256: "sha" }]
  }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.some((item) => item.includes("missing_artifact")));
});

test("research audit blocks prohibited recommendation terms in reports", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "reports", "bad.md"), "BUY now");
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("prohibited_recommendation_term")));
});

test("research audit warns when local build verification is missing in existing research root", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "datasets.json"), JSON.stringify({ manifests: [] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.includes("local_build_verification_missing"));
});

test("research audit blocks sensitive keys in user offline metadata", () => {
  const root = tempResearchRoot();
  const offline = mkdtempSync(join(tmpdir(), "hermes-audit-offline-"));
  writeFileSync(join(offline, "offline.csv"), "timestamp,open,high,low,close,volume\n1,1,1,1,1,1\n");
  writeFileSync(join(offline, "offline.meta.json"), JSON.stringify({ sourceLabel: "x", exchangeLabel: "y", symbol: "BTCUSDT", timeframe: "5m", sourceType: "user_offline", privateKey: "blocked" }));
  const report = runResearchAudit({ root, userOfflineRoot: offline });
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("user_offline_meta_sensitive_key")));
});

test("research audit warns when user offline pair is incomplete", () => {
  const root = tempResearchRoot();
  const offline = mkdtempSync(join(tmpdir(), "hermes-audit-offline-"));
  writeFileSync(join(offline, "offline.csv"), "timestamp,open,high,low,close,volume\n1,1,1,1,1,1\n");
  const report = runResearchAudit({ root, userOfflineRoot: offline });
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.some((item) => item.includes("user_offline_pair_not_ready")));
});

test("research audit warns when institutional dossier markdown/json pair is missing", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "reports", "sample_institutional_dossier.md"), "# Hermes Institutional Research Dossier");
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.some((item) => item.includes("dossier_json_pair_missing")));
});

test("research audit warns when catalog is missing in existing research root", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.includes("user_offline_catalog_missing"));
});

test("research audit blocks portfolio robustness above data cap", () => {
  const root = tempResearchRoot();
  mkdirSync(join(root, "portfolio_dossiers"), { recursive: true });
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "portfolio_dossiers", "bad_portfolio_dossier.json"), JSON.stringify({ datasetCount: 0, robustnessScore: { verdict: "paper_candidate", totalScore: 90 } }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("robustness_score_exceeds_data_cap")));
});

test("research audit blocks active feature leakage", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "feature_store.json"), JSON.stringify({ features: [{ featureId: "future", status: "active", usesFutureData: true, inputFields: ["close"] }] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("active_feature_future_leakage")));
});

test("research audit blocks forbidden signal action", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "signals.json"), JSON.stringify({ signals: [{ finalAction: "live_execution" }] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.includes("signal_registry_forbidden_action"));
});

test("research audit blocks research notes with execution instruction flag", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "research_notes.json"), JSON.stringify({ notes: [{ forbiddenExecutionInstructionPresent: true }] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.includes("research_note_contains_execution_instruction"));
});

test("research audit checks matrix artifact directory", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  mkdirSync(join(root, "matrices"), { recursive: true });
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.includes("strategy_lab_matrix_artifacts_missing"));
});

test("research audit blocks candidate ranking high rebate promotion", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  mkdirSync(join(root, "candidate_rankings"), { recursive: true });
  writeFileSync(join(root, "candidate_rankings", "bad.json"), JSON.stringify({ candidateCount: 1, topCandidates: [], candidates: [{ verdict: "paper_replay_candidate", downgradeReasons: ["rebate_dependency_high"] }] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("candidate_ranking_rebate_dependency_not_downgraded")));
});

test("research audit blocks paper replay missing linked artifact", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  mkdirSync(join(root, "paper_replays", "r1"), { recursive: true });
  writeFileSync(join(root, "paper_replays", "r1", "summary.json"), JSON.stringify({ signalCount: 1, replaySeriesPath: join(root, "missing.json") }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.some((item) => item.includes("paper_replay_linked_artifact_missing")));
});

test("research audit warns when strategy lab dossier directory is empty", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  mkdirSync(join(root, "strategy_lab_dossiers"), { recursive: true });
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.includes("strategy_lab_dossier_missing"));
});

test("research audit checks strategy lab result index shape", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "waiting_for_first_real_data.json"), JSON.stringify({ candidateCount: 0 }));
  writeFileSync(join(root, "user_command_summary.json"), JSON.stringify({ status: "waiting_for_real_data", commands: [] }));
  writeFileSync(join(root, "strategy_lab_result_index.json"), JSON.stringify({ runs: "bad" }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.includes("strategy_lab_result_index_shape_invalid"));
});

test("research audit blocks invalid user command summary", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "waiting_for_first_real_data.json"), JSON.stringify({ candidateCount: 0 }));
  writeFileSync(join(root, "strategy_lab_result_index.json"), JSON.stringify({ runs: [] }));
  writeFileSync(join(root, "user_command_summary.json"), JSON.stringify({ status: "waiting_for_real_data", commands: "bad" }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.blocked.includes("user_command_summary_shape_invalid"));
});

test("research audit warns when waiting report is missing in research root", () => {
  const root = tempResearchRoot();
  writeFileSync(join(root, "local_build_verification.json"), JSON.stringify({ records: [] }));
  writeFileSync(join(root, "user_offline_catalog.json"), JSON.stringify({ datasets: [], readyCount: 0 }));
  writeFileSync(join(root, "strategy_lab_result_index.json"), JSON.stringify({ runs: [] }));
  writeFileSync(join(root, "user_command_summary.json"), JSON.stringify({ status: "waiting_for_real_data", commands: [] }));
  const report = runResearchAudit(root);
  assert.equal(report.status, "WARNING");
  assert.ok(report.warnings.includes("first_real_data_waiting_report_missing"));
});
