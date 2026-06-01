import { DataTable } from "../../components/tables/DataTable.tsx";
import { runBuildReadinessAudit } from "../../lib/buildReadinessAudit.ts";
import { listLocalBuildVerificationRecords } from "../../lib/localBuildVerification.ts";

export default function LocalValidationPage() {
  const readiness = runBuildReadinessAudit();
  const records = listLocalBuildVerificationRecords();
  const latest = records.at(-1);
  const checklist = [
    ["npm available", latest?.npmVersion === "unknown" ? "manual_check_required" : latest?.npmVersion ?? "manual_check_required", "run npm -v locally"],
    ["npm install completed", latest?.npmInstallStatus ?? "manual_check_required", "run npm install"],
    ["typecheck completed", latest?.typecheckStatus ?? "manual_check_required", "run npm run typecheck"],
    ["build completed", latest?.buildStatus ?? "manual_check_required", "run npm run build"],
    ["dev server started", latest?.devServerStatus ?? "manual_check_required", "run npm run dev"],
    ["user screenshot required", String(latest?.userScreenshotRequired ?? true), "capture browser evidence"]
  ];
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Local Validation</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${readiness.readinessVerdict === "pass" ? "good" : "bad"}`}>{readiness.readinessVerdict}</span>
      </div>
      <section className="card">
        <DataTable headers={["Checklist", "Status", "Action"]} rows={checklist} />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Static Audit", "Value", "Notes"]}
          rows={[
            ["packageJsonExists", String(readiness.packageJsonExists), readiness.missingScripts.join(",") || "scripts present"],
            ["tsconfigExists", String(readiness.tsconfigExists), readiness.missingRoutes.join(",") || "routes present"],
            ["componentImportsKnown", String(readiness.componentImportsKnown), readiness.warnings.join(",") || "static imports resolved"],
            ["docsExist", String(readiness.docsExist), "local environment guide required"]
          ]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Record", "Final Verdict", "Build", "Dev", "URL"]}
          rows={latest ? [[latest.id, latest.finalVerdict, latest.buildStatus, latest.devServerStatus, latest.devServerUrl || "not_reported"]] : [["no_record", "unverified", "not_run", "not_run", "not_reported"]]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Local Command", "Purpose", "Claim Boundary"]}
          rows={[
            ["node scripts/record-local-build-verification.mjs --npmInstall pass --typecheck pass --build pass --devServer pass --url http://localhost:3000", "record user-reported local verification", "does not run npm automatically"],
            ["npm run typecheck", "TypeScript verification", "must be run by user local npm"],
            ["npm run build", "Next.js build verification", "unverified until user records pass"],
            ["npm run dev", "local UI smoke test", "requires browser screenshot evidence"]
          ]}
        />
      </section>
    </>
  );
}
