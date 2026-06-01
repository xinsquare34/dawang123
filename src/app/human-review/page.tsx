import { DataTable } from "../../components/tables/DataTable.tsx";
import { summarizeReviewQueue } from "../../lib/humanReviewWorkbench.ts";

export default function HumanReviewPage() {
  const queue = summarizeReviewQueue();
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Human Review Workbench</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">manual review required</span>
      </div>
      <section className="card">
        <DataTable headers={["Pending", "Approved For More Research", "Rejected", "Boundary"]} rows={[[queue.pendingCount, queue.approvedCount, queue.rejectedCount, "cannot authorize live execution"]]} />
      </section>
    </>
  );
}
