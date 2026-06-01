import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { mockScanResult } from "../../lib/mockData.ts";

export default function ParameterScanPage() {
  const ledger = mockScanResult.ledger;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Parameter Scan</h2>
          <p>MultipleTestingLedger is mandatory; missing ledger marks best candidates unreliable</p>
        </div>
        <span className={`badge ${ledger.overfitWarning ? "bad" : "good"}`}>{ledger.overfitWarning ? "overfit warning" : "ledger present"}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Parameter Sets" value={ledger.testedParameterSets} />
        <MetricCard label="Passed" value={ledger.passedCount} />
        <MetricCard label="Rejected" value={ledger.rejectedCount} />
        <MetricCard label="Strategies" value={ledger.testedStrategies.join(", ")} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Candidate", "Net Return", "Profit Factor", "Verdict"]}
          rows={mockScanResult.reports.slice(0, 10).map((report, index) => [
            `set_${index + 1}`,
            `${(report.netReturnAfterFunding * 100).toFixed(2)}%`,
            Number.isFinite(report.profitFactor) ? report.profitFactor.toFixed(2) : "inf",
            report.verdict
          ])}
        />
      </section>
    </>
  );
}
