import { DataTable } from "../../components/tables/DataTable.tsx";
import { DEFAULT_EXIT_RULES, evaluateExitRule, rankExitRulesByRobustness } from "../../lib/exitStrategyLab.ts";
import { runStoplossMatrix } from "../../lib/stoplossMatrix.ts";
import { runTakeprofitMatrix } from "../../lib/takeprofitMatrix.ts";
import { runTimeStopMatrix } from "../../lib/timeStopMatrix.ts";
import { runTrailingStopMatrix } from "../../lib/trailingStopMatrix.ts";

export default function ExitLabPage() {
  const exitResults = rankExitRulesByRobustness(DEFAULT_EXIT_RULES.map((rule) => evaluateExitRule({ rule, datasetId: "waiting_for_user_offline_data" })));
  const stoploss = runStoplossMatrix();
  const takeprofit = runTakeprofitMatrix();
  const trailing = runTrailingStopMatrix();
  const timeStop = runTimeStopMatrix();
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Exit Strategy Lab</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">matrix review</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Exit Rule", "Type", "Net After Cost", "Drawdown", "Verdict"]}
          rows={exitResults.map((result) => [result.exitRuleId, result.exitReasonDistribution ? Object.keys(result.exitReasonDistribution).join(",") : "unknown", result.netAfterCost.toFixed(2), result.maxDrawdown.toFixed(2), result.verdict])}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Matrix", "Tested", "Stable Region", "Verdict"]}
          rows={[
            ["Stoploss", stoploss.testedCount, stoploss.stableRegion.length, stoploss.verdict],
            ["Takeprofit", takeprofit.testedCount, takeprofit.stableRegion.length, takeprofit.verdict],
            ["Trailing", trailing.testedCount, trailing.stableRegion.length, trailing.verdict],
            ["Time Stop", timeStop.testedCount, timeStop.avgHoldBars.toFixed(1), timeStop.verdict]
          ]}
        />
      </section>
    </>
  );
}
