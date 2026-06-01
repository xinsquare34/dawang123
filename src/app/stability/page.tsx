import { DataTable } from "../../components/tables/DataTable.tsx";
import { auditCrossDatasetStability } from "../../lib/crossDatasetStability.ts";
import { auditCrossRegimePerformance } from "../../lib/crossRegimeAudit.ts";
import { auditMultiTimeframeConsistency } from "../../lib/multiTimeframeConsistency.ts";

export default function StabilityPage() {
  const crossDataset = auditCrossDatasetStability({
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum_v1",
    performances: []
  });
  const crossRegime = auditCrossRegimePerformance({ strategyName: "Trend Momentum", performances: [] });
  const multiTimeframe = auditMultiTimeframeConsistency({ strategyName: "Trend Momentum", symbol: "pending", results: [] });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Stability Audits</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge bad">needs real offline datasets</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Audit", "Score", "Verdict", "Reasons"]}
          rows={[
            ["cross dataset", crossDataset.stabilityScore, crossDataset.verdict, crossDataset.reasons.join(",") || "none"],
            ["cross regime", "n/a", crossRegime.verdict, crossRegime.regimeOverfitWarnings.join(",") || "none"],
            ["multi timeframe", multiTimeframe.consistencyScore, multiTimeframe.verdict, multiTimeframe.conflictWarnings.join(",") || "none"]
          ]}
        />
      </section>
    </>
  );
}
