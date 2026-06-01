import { parseRecordLocalBuildVerificationArgs } from "../src/lib/cliArgs.ts";
import { createLocalBuildChecklist, updateLocalBuildStep } from "../src/lib/localBuildVerification.ts";

const args = parseRecordLocalBuildVerificationArgs(process.argv.slice(2));
let record = createLocalBuildChecklist({
  nodeVersion: args.nodeVersion,
  npmVersion: args.npmVersion,
  devServerUrl: args.devServerUrl,
  storagePath: args.storagePath,
  notes: ["User-reported local build verification. This script does not run npm commands."]
});

record = updateLocalBuildStep({
  id: record.id,
  step: "npmInstallStatus",
  status: args.npmInstallStatus,
  storagePath: args.storagePath,
  userReportedError: args.npmInstallStatus === "fail" ? args.userReportedError : undefined
});
record = updateLocalBuildStep({
  id: record.id,
  step: "typecheckStatus",
  status: args.typecheckStatus,
  storagePath: args.storagePath,
  userReportedError: args.typecheckStatus === "fail" ? args.userReportedError : undefined
});
record = updateLocalBuildStep({
  id: record.id,
  step: "buildStatus",
  status: args.buildStatus,
  storagePath: args.storagePath,
  userReportedError: args.buildStatus === "fail" ? args.userReportedError : undefined
});
record = updateLocalBuildStep({
  id: record.id,
  step: "devServerStatus",
  status: args.devServerStatus,
  storagePath: args.storagePath,
  devServerUrl: args.devServerUrl,
  userReportedError: args.devServerStatus === "fail" ? args.userReportedError : undefined
});

console.log(JSON.stringify({
  status: record.finalVerdict === "pass" ? "PASS" : record.finalVerdict === "fail" ? "FAIL" : "WARNING",
  record,
  uiReadiness: record.buildStatus === "pass" && record.devServerStatus === "pass" ? "verified_by_user_report" : "incomplete",
  note: "Hermes records the user's local verification result; it does not claim build success unless pass is explicitly recorded."
}, null, 2));
