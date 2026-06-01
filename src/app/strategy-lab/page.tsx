import { DataTable } from "../../components/tables/DataTable.tsx";
import { DEFAULT_ENTRY_RULES, evaluateEntryRules } from "../../lib/strategyEntryLab.ts";

export default function StrategyEntryLabPage() {
  const results = evaluateEntryRules({ rows: [], datasetId: "waiting_for_user_offline_data" });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Strategy Entry Lab</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">signals only</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Rule", "Family", "Side", "Status", "Required Features"]}
          rows={DEFAULT_ENTRY_RULES.map((rule) => [rule.name, rule.strategyFamily, rule.side, rule.status, rule.requiredFeatures.join(", ")])}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Rule", "Signals", "Accepted", "Rejected", "Verdict"]}
          rows={results.map((result) => [result.ruleId, result.signalCount, result.acceptedSignalCount, result.rejectedSignalCount, result.verdict])}
        />
      </section>
    </>
  );
}
