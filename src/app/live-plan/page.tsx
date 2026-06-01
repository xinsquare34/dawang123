import { DataTable } from "../../components/tables/DataTable.tsx";
import { mockLiveReadiness } from "../../lib/mockData.ts";
import { createManualLiveTestPlan } from "../../lib/liveReadiness.ts";

export default function LivePlanPage() {
  const plan = createManualLiveTestPlan("trend_momentum", mockLiveReadiness);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Manual Live Test Plan</h2>
          <p>This page creates a human review plan only; it contains no real order code</p>
        </div>
        <span className="badge warn">{mockLiveReadiness.grade}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Field", "Value", "Boundary"]}
          rows={[
            ["requiresHumanConfirm", String(plan.requiresHumanConfirm), "mandatory"],
            ["maxSingleTradeRiskPct", `${plan.maxSingleTradeRiskPct}%`, "small manual test cap"],
            ["maxDailyLossPct", `${plan.maxDailyLossPct}%`, "daily stop"],
            ["maxConsecutiveLosses", plan.maxConsecutiveLosses, "manual stop"],
            ["killSwitchRequired", String(plan.killSwitchRequired), "mandatory"],
            ["realExecutionCodeIncluded", String(plan.realExecutionCodeIncluded), "fixed false"],
            ["apiKeyRequired", String(plan.apiKeyRequired), "fixed false"],
            ["exchangeConnectionRequired", String(plan.exchangeConnectionRequired), "fixed false"],
            ["status", plan.status, "plan only"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Allowed Only After", "Status"]}
          rows={[
            ["independent human review", "pending"],
            ["paper replay stability", "pending"],
            ["testnet-only rehearsal", "pending"],
            ["explicit manual confirmation", "pending"]
          ]}
        />
      </section>
    </>
  );
}
