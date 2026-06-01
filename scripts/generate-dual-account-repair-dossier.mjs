#!/usr/bin/env node
import { generateAndSaveDualAccountRepairDossier } from "../src/lib/dualAccountRepairDossier.ts";

const dossier = generateAndSaveDualAccountRepairDossier();
console.log(JSON.stringify({
  verdict: dossier.verdict,
  noLiveExecution: dossier.noLiveExecution,
  forbiddenWordsFound: dossier.forbiddenWordsFound
}, null, 2));
