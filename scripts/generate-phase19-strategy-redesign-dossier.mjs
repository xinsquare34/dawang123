#!/usr/bin/env node
import { generatePhase19StrategyRedesignDossierJson, writePhase19StrategyRedesignDossier } from "../src/lib/phase19StrategyRedesignDossier.ts";

const dossier = writePhase19StrategyRedesignDossier(generatePhase19StrategyRedesignDossierJson());
console.log(JSON.stringify({ dossierId: dossier.dossierId, noLiveExecution: dossier.noLiveExecution, forbiddenWordsFound: dossier.forbiddenWordsFound }, null, 2));
