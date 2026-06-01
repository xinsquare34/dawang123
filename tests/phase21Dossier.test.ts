import test from "node:test";
import assert from "node:assert/strict";
import { generatePhase21ExpandedPaperReplayDossierJson, generatePhase21ExpandedPaperReplayDossierMarkdown, validatePhase21ExpandedPaperReplayDossier, writePhase21ExpandedPaperReplayDossier } from "../src/lib/phase21ExpandedPaperReplayDossier.ts";

test("phase21 dossier json marks no live execution", () => {
  assert.equal(generatePhase21ExpandedPaperReplayDossierJson().noLiveExecution, true);
});

test("phase21 dossier markdown has title", () => {
  assert.ok(generatePhase21ExpandedPaperReplayDossierMarkdown().includes("Phase 21 Expanded Dual-Account Paper Replay Validation"));
});

test("phase21 dossier markdown includes safety boundary", () => {
  assert.ok(generatePhase21ExpandedPaperReplayDossierMarkdown().includes("Safety Boundary"));
});

test("phase21 dossier markdown includes expanded stability", () => {
  assert.ok(generatePhase21ExpandedPaperReplayDossierMarkdown().includes("Expanded Stability"));
});

test("phase21 dossier markdown includes no-trade audit", () => {
  assert.ok(generatePhase21ExpandedPaperReplayDossierMarkdown().includes("No-Trade Audit"));
});

test("phase21 dossier validation passes generated markdown", () => {
  assert.equal(validatePhase21ExpandedPaperReplayDossier(generatePhase21ExpandedPaperReplayDossierMarkdown()).verdict, "pass");
});

test("phase21 dossier validation blocks forbidden words", () => {
  assert.equal(validatePhase21ExpandedPaperReplayDossier("GO LIVE").verdict, "blocked");
});

test("phase21 dossier writer writes markdown and json", () => {
  const dossier = writePhase21ExpandedPaperReplayDossier();
  assert.ok(dossier.dossierId.startsWith("phase21_expanded_paper_replay_"));
});

test("phase21 dossier does not authorize account access", () => {
  assert.ok(generatePhase21ExpandedPaperReplayDossierMarkdown().includes("no account access"));
});

test("phase21 dossier states diagnostic 5m scope", () => {
  assert.ok(generatePhase21ExpandedPaperReplayDossierMarkdown().includes("5m remains diagnostic"));
});

