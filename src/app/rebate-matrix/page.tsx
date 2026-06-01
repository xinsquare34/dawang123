import { DataTable } from "../../components/tables/DataTable.tsx";
import { runFeeRebateScenarioMatrix } from "../../lib/feeRebateScenarioMatrix.ts";

export default function RebateMatrixPage() {
  const matrix = runFeeRebateScenarioMatrix({ grossPnL: 45, notional: 10000, slippageCost: 8, fundingCost: 1 });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Fee/Rebate Scenario Matrix</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge warn">rebate is cost input</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Rebate Rate", "Fee Paid", "Rebate", "Effective Fee", "Net After Cost", "Verdict"]}
          rows={matrix.scenarioResults.map((result) => [`${(result.rebateRate * 100).toFixed(0)}%`, result.feePaid.toFixed(2), result.rebateReceived.toFixed(2), result.effectiveFee.toFixed(2), result.netAfterCost.toFixed(2), result.verdict])}
        />
      </section>
    </>
  );
}
