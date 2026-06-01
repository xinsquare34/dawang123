#!/usr/bin/env node
import { buildPaperReplayEligibilityGate, generatePublicKlinePortfolioDossier } from "../src/lib/publicKlineResearchArtifacts.ts";
const dossier = generatePublicKlinePortfolioDossier(".");
const eligibility = buildPaperReplayEligibilityGate(".");
console.log(JSON.stringify({
  status: dossier.dossier.finalInstitutionalVerdict,
  markdownPath: dossier.markdownPath,
  jsonPath: dossier.jsonPath,
  paperReplayEligibilityPath: eligibility.path,
  eligibleForPaperReplay: eligibility.eligibility.eligibleForPaperReplay,
  safetyBoundary: "Research / Backtest / Paper / Testnet-ready / No Live Execution"
}, null, 2));
