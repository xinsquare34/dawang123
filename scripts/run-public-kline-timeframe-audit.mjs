#!/usr/bin/env node
import { runPublicKlineTimeframeAudit } from "../src/lib/publicKlineResearchArtifacts.ts";
const output = runPublicKlineTimeframeAudit(".");
console.log(JSON.stringify({ status: output.report.verdict, jsonPath: output.jsonPath, markdownPath: output.mdPath, score: output.report.consistencyScore, safetyBoundary: "No Live Execution" }, null, 2));
