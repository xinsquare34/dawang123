import { buildLocalEngineeringClosureReport, writeLocalEngineeringClosureReport } from "../src/lib/localEngineeringClosure.ts";

const report = writeLocalEngineeringClosureReport(buildLocalEngineeringClosureReport("."));
console.log(JSON.stringify(report, null, 2));

if (report.verdict === "blocked") process.exit(2);
