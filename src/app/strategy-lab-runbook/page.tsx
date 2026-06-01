import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildFirstRealDataWaitingReport } from "../../lib/firstRealDataWaitingReport.ts";
import { buildLocalBuildClosureChecklist, summarizeLocalBuildClosureChecklist } from "../../lib/localBuildClosureChecklist.ts";
import { evaluateRealDataGateFromDirectory } from "../../lib/realDataGate.ts";
import { buildUserCommandSummary } from "../../lib/userCommandSummary.ts";

export default function StrategyLabRunbookPage() {
  const waitingReport = buildFirstRealDataWaitingReport();
  const localBuild = buildLocalBuildClosureChecklist();
  const realDataGate = evaluateRealDataGateFromDirectory();
  const commandSummary = buildUserCommandSummary({ npmAvailable: false, localBuild, realDataGate });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Strategy Lab Runbook</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge warn">{commandSummary.status}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Step", "Command or Check", "Status"]}
          rows={[
            ["1", "cd /Users/XinXin/Desktop/xinxin123 && node -v && npm -v", "user local verification required"],
            ["2", "npm install && npm run typecheck && npm run build && npm run dev", "do not claim success until user records pass"],
            ["3", waitingReport.commandsToPrepareData[0] ?? "prepare command unavailable", "local CSV normalization only"],
            ["4", waitingReport.commandsToRunSingleLab[0] ?? "single lab command unavailable", realDataGate.readyForTrialCount > 0 ? "ready after CSV/meta" : "waiting_for_user_data"],
            ["5", waitingReport.commandsToRunBatchLab[0] ?? "batch lab command unavailable", realDataGate.readyForTrialCount > 1 ? "ready for batch" : "needs more ready datasets"],
            ["6", "node scripts/audit-safety.mjs && node scripts/audit-research.mjs", "must pass or warn without BLOCKED"]
          ]}
        />
      </section>
      <section className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="metric-label">Local Build Closure</div>
          <div className="metric-value">{localBuild.uiReadiness}</div>
          <div className="metric-sub">{summarizeLocalBuildClosureChecklist(localBuild)}</div>
        </div>
        <div className="card">
          <div className="metric-label">Real Data Gate</div>
          <div className="metric-value">{realDataGate.verdict}</div>
          <div className="metric-sub">{realDataGate.readySymbols.join(",") || "no user offline CSV/meta ready"}</div>
        </div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <div className="metric-label">Next User Commands</div>
        <pre>{commandSummary.commands.join("\n")}</pre>
      </section>
    </>
  );
}
