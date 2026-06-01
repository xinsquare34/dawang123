import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildArtifactManifestIndex } from "../../lib/artifactManifest.ts";

export default function RealTrialsPage() {
  const artifactIndex = buildArtifactManifestIndex({ root: "data/research/real_offline_trials" });
  const dossierArtifacts = artifactIndex.artifacts.filter((artifact) => artifact.path.includes("institutional_dossier"));
  const rows = dossierArtifacts.length === 0
    ? [["no_trials", "awaiting_user_csv", "none", "none", "SYSTEM SAFE"]]
    : dossierArtifacts.map((artifact) => [
      artifact.artifactId,
      artifact.path,
      artifact.sha256.slice(0, 16),
      String(artifact.integrityVerified),
      "SYSTEM SAFE"
    ]);
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Real Offline Trials</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">dossier audit</span>
      </div>
      <section className="card">
        <DataTable headers={["Trial Artifact", "Dossier Path", "SHA256", "Integrity", "Safety"]} rows={rows} />
      </section>
    </>
  );
}
