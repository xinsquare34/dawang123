import { SafetyBoundaryPanel } from "../../components/safety/SafetyBoundaryPanel.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { scanForForbiddenExecutionPaths } from "../../lib/safety.ts";

export default function SafetyPage() {
  const scan = scanForForbiddenExecutionPaths(".");
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Safety Boundary</h2>
          <p>Any dangerous flag mutation returns SYSTEM BLOCKED / SAFETY BOUNDARY VIOLATION</p>
        </div>
        <span className="badge good">default deny</span>
      </div>
      <SafetyBoundaryPanel />
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Scan Field", "Value"]}
          rows={[
            ["status", scan.status],
            ["totalMatches", scan.matches.length],
            ["blockedMatches", scan.blockedMatches.length],
            ["warningMatches", scan.warningMatches.length]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Forbidden Path", "MVP State"]}
          rows={[
            ["real exchange execution", "blocked"],
            ["API key read/write", "blocked"],
            ["self-trading", "blocked"],
            ["wash trading", "blocked"],
            ["rebate farming", "blocked"],
            ["automatic live trading", "blocked"]
          ]}
        />
      </section>
    </>
  );
}
