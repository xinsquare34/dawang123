import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildSyntheticBreakoutObservations, evaluateFakeBreakoutFilter } from "../../lib/fakeBreakoutFilterLab.ts";

export default function FakeBreakoutPage() {
  const result = evaluateFakeBreakoutFilter({ observations: buildSyntheticBreakoutObservations() });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Fake Breakout Filter Lab</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{result.verdict}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Detected", "Rejected", "Allowed", "False Positive Est.", "Avoided Loss Est.", "Missed Opportunity Est."]}
          rows={[[result.detectedBreakouts, result.rejectedBreakouts, result.allowedBreakouts, result.falsePositiveEstimate.toFixed(2), result.avoidedLossEstimate.toFixed(4), result.missedOpportunityEstimate.toFixed(4)]]}
        />
      </section>
    </>
  );
}
