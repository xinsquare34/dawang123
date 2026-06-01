export function MetricCard({ label, value, sub }: { label: string; value: string | number; sub?: string | number }) {
  return (
    <section className="card">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      {sub ? <div className="metric-sub">{sub}</div> : null}
    </section>
  );
}
