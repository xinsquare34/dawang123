import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createFailureAnalysisNote, createNextExperimentPlan, createResearchNote, detectContradictionsAcrossReports, listResearchNotes, summarizeDossierToNote, validateNoExecutionInstructions } from "../src/lib/researchAgentNotebook.ts";

function path(): string {
  return join(mkdtempSync(join(tmpdir(), "hermes-notes-")), "research_notes.json");
}

test("research notebook creates research-only note", () => {
  const p = path();
  const note = createResearchNote({ author: "codex", linkedExperimentIds: [], linkedDatasetIds: [], linkedStrategyVersions: [], linkedArtifacts: [], noteType: "risk_review", content: "Review slippage sensitivity.", riskFlags: [], actionItems: ["rerun offline validation"], path: p });
  assert.equal(listResearchNotes(p)[0]?.noteId, note.noteId);
});

test("research notebook blocks execution instructions", () => {
  assert.equal(validateNoExecutionInstructions("please GO LIVE").valid, false);
  assert.throws(() => createResearchNote({ author: "research_agent", linkedExperimentIds: [], linkedDatasetIds: [], linkedStrategyVersions: [], linkedArtifacts: [], noteType: "next_experiment_plan", content: "GO LIVE", riskFlags: [], actionItems: [] }), /forbidden_execution/);
});

test("research notebook summarizes dossier", () => {
  const note = summarizeDossierToNote({ dossierId: "dossier_1", summary: "needs more data", path: path() });
  assert.equal(note.noteType, "dossier_summary");
});

test("research notebook creates failure analysis and next experiment plan", () => {
  assert.equal(createFailureAnalysisNote({ failureId: "f1", analysis: "High slippage in stress replay.", path: path() }).noteType, "failure_analysis");
  assert.equal(createNextExperimentPlan({ strategyVersionId: "v1", plan: "Run more offline walk-forward windows.", path: path() }).noteType, "next_experiment_plan");
});

test("research notebook detects contradictory reports", () => {
  const note = detectContradictionsAcrossReports([{ id: "a", verdict: "pass" }, { id: "b", verdict: "reject" }]);
  assert.equal(note?.noteType, "contradiction_report");
});
