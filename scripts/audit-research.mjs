import { runResearchAudit } from "../src/lib/auditResearch.ts";

const report = runResearchAudit("data/research");
console.log(JSON.stringify(report, null, 2));

if (report.status === "BLOCKED") {
  process.exit(2);
}
