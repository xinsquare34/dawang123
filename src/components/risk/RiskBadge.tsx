export function RiskBadge({ value }: { value: "low" | "medium" | "high" | string }) {
  const className = value === "high" ? "bad" : value === "medium" ? "warn" : "good";
  return <span className={`badge ${className}`}>{value}</span>;
}
