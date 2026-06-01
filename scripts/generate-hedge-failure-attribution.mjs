#!/usr/bin/env node
import { writeHedgeFailureAttribution } from "../src/lib/hedgeFailureAttribution.ts";

const report = writeHedgeFailureAttribution();
console.log(JSON.stringify({
  verdict: report.verdict,
  totalFailedCycles: report.totalFailedCycles,
  topRepairTargets: report.topRepairTargets
}, null, 2));
