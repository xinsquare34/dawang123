import { readFileSync } from "node:fs";
import { buildCorrectedPromotionReport, writeCorrectedPromotionReport } from "../src/lib/correctedHedgeCycleMetrics.ts";

const robustnessPath = process.argv.includes("--robustness")
  ? process.argv[process.argv.indexOf("--robustness") + 1]
  : "k线数据分析/indexes/corrected_dual_account_robustness.json";

const robustness = JSON.parse(readFileSync(robustnessPath, "utf8"));
const report = writeCorrectedPromotionReport(buildCorrectedPromotionReport(robustness));
console.log(JSON.stringify(report, null, 2));
