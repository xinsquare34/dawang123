#!/usr/bin/env node
import { writePhase21ExpandedPaperReplayDossier } from "../src/lib/phase21ExpandedPaperReplayDossier.ts";

if (import.meta.url === `file://${process.argv[1]}`) {
  const dossier = writePhase21ExpandedPaperReplayDossier();
  console.log(JSON.stringify({
    dossierId: dossier.dossierId,
    noLiveExecution: dossier.noLiveExecution,
    forbiddenWordsFound: dossier.forbiddenWordsFound
  }, null, 2));
}

