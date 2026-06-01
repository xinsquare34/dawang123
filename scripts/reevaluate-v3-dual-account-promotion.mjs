#!/usr/bin/env node
import { runV3HedgeCycleReaudit } from "../src/lib/v3HedgeCycleReaudit.ts";

const result = runV3HedgeCycleReaudit();
console.log(JSON.stringify({ verdict: result.promotion.verdict, reasons: result.promotion.reasons }, null, 2));
