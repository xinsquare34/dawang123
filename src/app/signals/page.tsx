import { DataTable } from "../../components/tables/DataTable.tsx";
import { summarizeSignalOutcomes } from "../../lib/signalRegistry.ts";
import { validateSignalRegistryCoverage } from "../../lib/signalRegistryBridge.ts";

export default function SignalsPage() {
  const summary = summarizeSignalOutcomes([]);
  const bridge = validateSignalRegistryCoverage({ expectedSignals: [], recordedSignals: [] });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Signal Registry</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">signals are not orders</span>
      </div>
      <section className="card">
        <DataTable headers={["Metric", "Value", "Boundary"]} rows={[
          ["signalCount", summary.count, "records research signals only"],
          ["hitRate", summary.hitRate, "cost-adjusted review only"],
          ["blockedSignals", summary.blocked, "risk filters are preserved"]
        ]} />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Bridge Verdict", "Expected", "Recorded", "Missing"]} rows={[[bridge.verdict, bridge.expectedSignalCount, bridge.recordedSignalCount, bridge.missingSignalCount]]} />
      </section>
    </>
  );
}
