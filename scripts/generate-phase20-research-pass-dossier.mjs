#!/usr/bin/env node
import { generatePhase20ResearchPassDossierJson, writePhase20ResearchPassDossier } from "../src/lib/phase20ResearchPassDossier.ts";

const dossier = writePhase20ResearchPassDossier(generatePhase20ResearchPassDossierJson());
console.log(JSON.stringify({ dossierId: dossier.dossierId, noLiveExecution: dossier.noLiveExecution, forbiddenWordsFound: dossier.forbiddenWordsFound }, null, 2));
