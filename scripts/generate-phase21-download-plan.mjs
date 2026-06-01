#!/usr/bin/env node
import { buildPhase21ExpandedDownloadPlan, writePhase21ExpandedDownloadPlan } from "../src/lib/phase21ExpandedPaperReplay.ts";

function parseArgs(argv) {
  const out = { months: ["2026-01", "2026-02", "2026-03", "2026-04"] };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const value = argv[index + 1];
    if (token === "--months" && value) {
      out.months = value.split(",").map((item) => item.trim()).filter(Boolean);
      index += 1;
    }
  }
  return out;
}

export { parseArgs };

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const plan = writePhase21ExpandedDownloadPlan(buildPhase21ExpandedDownloadPlan(args.months));
  console.log(JSON.stringify({
    itemCount: plan.items.length,
    primaryItemCount: plan.items.filter((item) => item.priority === "primary_15m").length,
    batchCommand: plan.batchCommand,
    normalizationCommand: plan.normalizationCommand,
    safetyBoundary: plan.safetyBoundary
  }, null, 2));
}

