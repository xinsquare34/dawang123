import { parseFirstTrialCliArgs } from "../src/lib/cliArgs.ts";
import { runFirstRealDatasetTrial } from "../src/lib/firstRealDatasetTrial.ts";
import { validateUserOfflineDataPair } from "../src/lib/userOfflineDataIntake.ts";

const args = parseFirstTrialCliArgs(process.argv.slice(2));
const intake = validateUserOfflineDataPair(args.csv, args.meta);
if (!intake.readyForTrial) {
  console.error(JSON.stringify({
    status: "BLOCKED",
    reason: "user_offline_intake_not_ready",
    blockingReasons: intake.blockingReasons,
    warnings: intake.warnings
  }, null, 2));
  process.exit(2);
}
const result = runFirstRealDatasetTrial({
  csvPath: args.csv,
  metadataPath: args.meta,
  strategyVersionId: args.strategy,
  strategyName: "Trend Momentum",
  parameterSet: { adx: 20, volumeRatio: 1.2 },
  costScenario: args.costScenario,
  validationConfig: { trainWindow: 120, testWindow: 40, stepSize: 40 },
  outputDir: args.out
});

console.log(JSON.stringify({
  verdict: result.verdict,
  dossierMarkdownPath: result.finalMarkdownReportPath,
  dossierJsonPath: result.finalJsonReportPath,
  datasetManifestId: result.datasetManifest.datasetId,
  experimentId: result.experimentRecord.experimentId,
  runId: result.runResult.runId,
  artifactIds: result.artifactRecords.map((artifact) => artifact.artifactId),
  promotionDecision: result.promotionDecision,
  safetyStatus: result.safetyStatus.status,
  warnings: result.warnings
}, null, 2));
