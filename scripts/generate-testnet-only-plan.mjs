#!/usr/bin/env node
import { writeTestnetOnlyPlanArtifacts } from "../src/lib/testnetOnlyPlan.ts";

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = writeTestnetOnlyPlanArtifacts();
  console.log(JSON.stringify({
    validation: result.validation.verdict,
    conclusion: result.plan.conclusion,
    currentAllowedStage: result.plan.paperToTestnetPromotionGate.allowedCurrentStage,
    noApiConnection: result.plan.architecture.noApiConnection,
    noCredentialStorage: result.plan.architecture.noCredentialStorage,
    noOrderSubmission: result.plan.architecture.noOrderSubmission,
    planPath: result.planPath,
    dossierMarkdownPath: result.dossierMarkdownPath,
    dossierJsonPath: result.dossierJsonPath
  }, null, 2));
}

