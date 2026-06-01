#!/usr/bin/env node
import { runPublicKlineStabilityAudit } from "../src/lib/publicKlineResearchArtifacts.ts";
const output = runPublicKlineStabilityAudit(".");
console.log(JSON.stringify({ status: output.report.verdict, jsonPath: output.jsonPath, markdownPath: output.mdPath, score: output.report.stabilityScore, safetyBoundary: "No Live Execution" }, null, 2));
