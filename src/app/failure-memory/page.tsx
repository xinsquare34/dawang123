import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildFailureMemoryReport } from "../../lib/failureMemoryBank.ts";
import { validateFailureMemoryCoverage } from "../../lib/failureMemoryBridge.ts";

export default function FailureMemoryPage() {
  const report = buildFailureMemoryReport([]);
  const bridge = validateFailureMemoryCoverage({ expectedFailureCount: 0, recordedFailures: [] });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Failure Memory</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">memory bank</span>
      </div>
      <section className="card">
        <DataTable headers={["Total", "Open", "Critical", "Boundary"]} rows={[[report.total, report.openCount, report.criticalCount, "failure knowledge only"]]} />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Bridge Verdict", "Expected", "Recorded", "Missing"]} rows={[[bridge.verdict, bridge.expectedFailureCount, bridge.recordedFailureCount, bridge.missingFailureCount]]} />
      </section>
    </>
  );
}
