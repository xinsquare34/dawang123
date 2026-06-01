#!/usr/bin/env node
import { writePhase18FailureDeltaReview } from "../src/lib/phase18FailureDeltaReview.ts";

const report = writePhase18FailureDeltaReview();
console.log(JSON.stringify({ status: "ok", verdict: report.verdict, phase17CycleCount: report.phase17CycleCount, phase18CycleCount: report.phase18CycleCount }, null, 2));
