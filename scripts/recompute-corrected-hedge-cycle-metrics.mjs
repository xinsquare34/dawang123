import { buildCorrectedHedgeCycleMetricsReport, loadCyclesForCorrection, writeCorrectedHedgeCycleMetricsReport } from "../src/lib/correctedHedgeCycleMetrics.ts";

const sourcePath = process.argv.includes("--source")
  ? process.argv[process.argv.indexOf("--source") + 1]
  : "k线数据分析/dual_account_replays_v4_3/hedge_cycle_journal.json";

const cycles = loadCyclesForCorrection(sourcePath);
const report = writeCorrectedHedgeCycleMetricsReport(buildCorrectedHedgeCycleMetricsReport({ cycles, sourcePath }));
console.log(JSON.stringify(report, null, 2));
