import test from "node:test";
import assert from "node:assert/strict";
import { generatePhase20ResearchPassDossierJson, generatePhase20ResearchPassDossierMarkdown, validatePhase20ResearchPassDossier, writePhase20ResearchPassDossier } from "../src/lib/phase20ResearchPassDossier.ts";

test("phase20 dossier json marks 15m primary", () => {
  assert.equal(generatePhase20ResearchPassDossierJson().primaryTimeframe, "15m");
});

test("phase20 dossier markdown includes anti-churn section", () => {
  assert.equal(generatePhase20ResearchPassDossierMarkdown().includes("Anti-Churn Gate"), true);
});

test("phase20 dossier validation catches forbidden words", () => {
  assert.equal(validatePhase20ResearchPassDossier("BUY").verdict, "blocked");
});

test("phase20 dossier generated markdown passes validation", () => {
  assert.equal(validatePhase20ResearchPassDossier(generatePhase20ResearchPassDossierMarkdown()).verdict, "pass");
});

test("phase20 dossier writes no-live json", () => {
  assert.equal(writePhase20ResearchPassDossier().noLiveExecution, true);
});
