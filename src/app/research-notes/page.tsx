import { DataTable } from "../../components/tables/DataTable.tsx";
import { detectContradictionsAcrossReports } from "../../lib/researchAgentNotebook.ts";

export default function ResearchNotesPage() {
  const contradiction = detectContradictionsAcrossReports([{ id: "a", verdict: "observe" }, { id: "b", verdict: "reject" }]);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Research Agent Notes</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">research only</span>
      </div>
      <section className="card">
        <DataTable headers={["Note Type", "Content", "Action Items"]} rows={[[contradiction?.noteType ?? "none", contradiction?.content ?? "no contradictions", contradiction?.actionItems.join(",") ?? "none"]]} />
      </section>
    </>
  );
}
