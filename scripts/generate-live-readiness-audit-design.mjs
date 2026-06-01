#!/usr/bin/env node
import { writeLiveReadinessAuditArtifacts } from "../src/lib/liveReadinessAuditDesign.ts";

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = writeLiveReadinessAuditArtifacts();
  console.log(JSON.stringify({
    validation: result.validation.verdict,
    conclusion: result.design.conclusion,
    currentVerdict: result.design.boundary.currentVerdict,
    noLiveExecution: result.design.boundary.noLiveExecution,
    noApiConnection: result.design.boundary.noApiConnection,
    noCredentialStorage: result.design.boundary.noCredentialStorage,
    noOrderSubmission: result.design.boundary.noOrderSubmission,
    liveShadowModeRequired: result.design.liveShadowMode.requiredBeforeAnyLivePilot,
    designPath: result.designPath,
    dossierMarkdownPath: result.dossierMarkdownPath,
    dossierJsonPath: result.dossierJsonPath
  }, null, 2));
}
