#!/usr/bin/env node
import { writePhase22HumanReviewArtifacts } from "../src/lib/phase22HumanReview.ts";

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = writePhase22HumanReviewArtifacts();
  console.log(JSON.stringify({
    conclusion: result.dossier.conclusion,
    reviewItemCount: result.dossier.items.length,
    itemsPath: result.itemsPath,
    dossierMarkdownPath: result.dossierMarkdownPath,
    dossierJsonPath: result.dossierJsonPath,
    lockPath: result.lockPath,
    canApproveLive: result.lock.canApproveLive
  }, null, 2));
}

