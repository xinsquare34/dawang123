import { auditProfitFactorIntegrity, loadHedgeCyclesFromJson, writeProfitFactorIntegrityReport } from "../src/lib/profitFactorIntegrity.ts";

const sourcePath = process.argv.includes("--source")
  ? process.argv[process.argv.indexOf("--source") + 1]
  : "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json";

const cycles = loadHedgeCyclesFromJson(sourcePath);
const report = writeProfitFactorIntegrityReport(auditProfitFactorIntegrity({ cycles, scope: "hedge_cycle_primary" }));
console.log(JSON.stringify(report, null, 2));

if (report.verdict === "blocked") process.exit(2);
