import test from "node:test";
import assert from "node:assert/strict";
import { generatePhase19StrategyRedesignDossierJson, generatePhase19StrategyRedesignDossierMarkdown, validatePhase19StrategyRedesignDossier, writePhase19StrategyRedesignDossier } from "../src/lib/phase19StrategyRedesignDossier.ts";

test("phase19 dossier json declares HedgeCycle primary", () => {
  const json = generatePhase19StrategyRedesignDossierJson();
  assert.equal(json.primaryMetric, "HedgeCycle");
});

test("phase19 dossier markdown includes no-trade section", () => {
  const markdown = generatePhase19StrategyRedesignDossierMarkdown(generatePhase19StrategyRedesignDossierJson());
  assert.equal(markdown.includes("No-Trade Policy"), true);
});

test("phase19 dossier validation catches forbidden terms", () => {
  const validation = validatePhase19StrategyRedesignDossier("BUY");
  assert.equal(validation.verdict, "blocked");
});

test("phase19 dossier validation passes generated markdown", () => {
  const markdown = generatePhase19StrategyRedesignDossierMarkdown(generatePhase19StrategyRedesignDossierJson());
  assert.equal(validatePhase19StrategyRedesignDossier(markdown).verdict, "pass");
});

test("phase19 dossier writes no-live json", () => {
  const json = writePhase19StrategyRedesignDossier(generatePhase19StrategyRedesignDossierJson());
  assert.equal(json.noLiveExecution, true);
});
