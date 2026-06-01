#!/usr/bin/env node
import { runPublicKlineRegimeAudit } from "../src/lib/publicKlineResearchArtifacts.ts";
const output = runPublicKlineRegimeAudit(".");
console.log(JSON.stringify({ status: output.report.verdict, jsonPath: output.jsonPath, markdownPath: output.mdPath, blockedRegimes: output.report.blockedRegimes, safetyBoundary: "No Live Execution" }, null, 2));
