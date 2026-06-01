import { auditHedgeCycleAccountingIntegrity, loadAccountingCycles, writeHedgeCycleAccountingIntegrityAudit } from "../src/lib/hedgeCycleAccountingIntegrityAudit.ts";

const sourcePath = process.argv.includes("--source")
  ? process.argv[process.argv.indexOf("--source") + 1]
  : "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json";

const cycles = loadAccountingCycles(sourcePath);
const report = writeHedgeCycleAccountingIntegrityAudit(auditHedgeCycleAccountingIntegrity(cycles));
console.log(JSON.stringify(report, null, 2));

if (report.verdict === "blocked") process.exit(2);
