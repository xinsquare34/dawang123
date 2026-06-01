import { DataTable } from "../../components/tables/DataTable.tsx";
import { buildArtifactManifestIndex } from "../../lib/artifactManifest.ts";
import { computeArtifactHash } from "../../lib/artifactStore.ts";

export default function ArtifactsPage() {
  const sampleContent = JSON.stringify({ researchOnly: true });
  const sha256 = computeArtifactHash(sampleContent);
  const sample = {
    artifactId: `artifact_${sha256.slice(0, 16)}`,
    type: "batch_report" as const,
    createdAt: new Date(0).toISOString(),
    path: "data/research/batch_reports/ui_artifact_sample.json",
    sha256,
    linkedExperimentId: null,
    linkedStrategyVersion: null,
    summary: "ui sample artifact"
  };
  const index = buildArtifactManifestIndex({ records: [sample] });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Artifacts</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${index.integrityStatus === "verified" ? "good" : "bad"}`}>{index.integrityStatus}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Artifact", "Type", "Path", "SHA256", "Integrity", "Linked Experiment"]}
          rows={index.artifacts.map((artifact) => [
            artifact.artifactId,
            artifact.type,
            artifact.path,
            artifact.sha256.slice(0, 16),
            String(artifact.integrityVerified),
            artifact.linkedExperimentId ?? "none"
          ])}
        />
      </section>
    </>
  );
}
