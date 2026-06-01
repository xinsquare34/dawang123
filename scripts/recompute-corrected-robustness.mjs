import { readFileSync } from "node:fs";
import { buildCorrectedRobustnessReport, writeCorrectedRobustnessReport } from "../src/lib/correctedHedgeCycleMetrics.ts";

const metricsPath = process.argv.includes("--metrics")
  ? process.argv[process.argv.indexOf("--metrics") + 1]
  : "k线数据分析/indexes/corrected_hedge_cycle_metrics.json";

const metrics = JSON.parse(readFileSync(metricsPath, "utf8"));
const report = writeCorrectedRobustnessReport(buildCorrectedRobustnessReport(metrics));
console.log(JSON.stringify(report, null, 2));
