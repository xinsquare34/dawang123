#!/usr/bin/env node
import { runV3HedgeCycleReaudit } from "../src/lib/v3HedgeCycleReaudit.ts";

const result = runV3HedgeCycleReaudit();
console.log(JSON.stringify({ verdict: result.robustness.verdict, totalScore: result.robustness.totalScore, reasons: result.robustness.reasons }, null, 2));
