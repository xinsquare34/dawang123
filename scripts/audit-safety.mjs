const { scanForForbiddenExecutionPaths } = await import("../src/lib/safety.ts");

const report = scanForForbiddenExecutionPaths(".");
console.log(JSON.stringify({
  status: report.status,
  total: report.matches.length,
  blocked: report.blockedMatches.length,
  warnings: report.warningMatches.length
}, null, 2));

if (report.status !== "PASS") {
  process.exit(2);
}
