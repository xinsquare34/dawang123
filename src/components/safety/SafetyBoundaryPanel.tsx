import { SAFE_RESEARCH_BOUNDARY, validateSafetyBoundary } from "../../lib/safety.ts";

export function SafetyBoundaryPanel() {
  const status = validateSafetyBoundary();
  return (
    <section className={`card ${status.blocked ? "danger-panel" : ""}`}>
      <div className="page-title" style={{ marginBottom: 8 }}>
        <div>
          <h2>{status.status}</h2>
          <p>{status.message}</p>
        </div>
        <span className={`badge ${status.blocked ? "bad" : "good"}`}>{status.blocked ? "BLOCKED" : "RESEARCH ONLY"}</span>
      </div>
      {Object.entries(SAFE_RESEARCH_BOUNDARY).map(([key, value]) => (
        <div className="status-row" key={key}>
          <span className="mono">{key}</span>
          <span className={`badge ${value ? "good" : "warn"}`}>{String(value)}</span>
        </div>
      ))}
    </section>
  );
}
