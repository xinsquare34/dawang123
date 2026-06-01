#!/usr/bin/env node
import { recalculatePublicKlineRobustness } from "../src/lib/publicKlineResearchArtifacts.ts";
const output = recalculatePublicKlineRobustness(".");
console.log(JSON.stringify({ status: output.score.verdict, path: output.path, totalScore: output.score.totalScore, safetyBoundary: "No Live Execution" }, null, 2));
