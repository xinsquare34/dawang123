#!/usr/bin/env node
import { writePhase19FailureAttribution } from "../src/lib/phase19FailureAttribution.ts";

const report = writePhase19FailureAttribution();
console.log(JSON.stringify({ verdict: report.verdict, primaryFailureCauses: report.primaryFailureCauses, phase20RepairTargets: report.phase20RepairTargets }, null, 2));
