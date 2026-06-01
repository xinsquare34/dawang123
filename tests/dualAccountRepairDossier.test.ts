import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateAndSaveDualAccountRepairDossier, generateDualAccountRepairDossierMarkdown, validateDualAccountRepairDossier } from "../src/lib/dualAccountRepairDossier.ts";

const input = {
  failureAttribution: {},
  repairedRanking: {},
  repairedReplaySummary: {},
  repairedStability: { verdict: "reject", reasons: ["expectancy"] },
  repairedRegime: { verdict: "reject", blockedRegimes: ["failed_breakout"] },
  repairedRobustness: { verdict: "research_only", totalScore: 40, reasons: ["rebate"] },
  repairedPromotion: { verdict: "research_only", reasons: ["eligibility"] }
};

test("repair dossier markdown includes required sections", () => {
  const markdown = generateDualAccountRepairDossierMarkdown(input);
  assert.match(markdown, /Failed Breakout Defense v2/);
});

test("repair dossier validation passes clean markdown", () => {
  const markdown = generateDualAccountRepairDossierMarkdown(input);
  assert.equal(validateDualAccountRepairDossier(markdown).verdict, "pass");
});

test("repair dossier validation blocks forbidden words", () => {
  assert.equal(validateDualAccountRepairDossier(`${generateDualAccountRepairDossierMarkdown(input)}\nBUY`).verdict, "blocked");
});

test("repair dossier saves files", () => {
  const dir = mkdtempSync(join(tmpdir(), "repair-dossier-"));
  const md = join(dir, "d.md");
  const json = join(dir, "d.json");
  const dossier = generateAndSaveDualAccountRepairDossier(md, json);
  assert.equal(dossier.noLiveExecution, true);
});

test("repair dossier markdown states offline boundary", () => {
  const dir = mkdtempSync(join(tmpdir(), "repair-dossier-"));
  const md = join(dir, "d.md");
  const json = join(dir, "d.json");
  generateAndSaveDualAccountRepairDossier(md, json);
  assert.match(readFileSync(md, "utf8"), /No Live Execution/);
});
