import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { mockPermutationResult } from "../../lib/mockData.ts";
import { blockPermutationTest } from "../../lib/permutation.ts";

export default function PermutationPage() {
  const block = blockPermutationTest({ returns: [0.01, -0.004, 0.006, -0.002, 0.003, -0.001, 0.002, 0.001, -0.003, 0.004], blockSize: 5, permutationCount: 500 });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Permutation Test</h2>
          <p>Default 1000 iterations; minimum 500; pass only moves to paper/manual review validation</p>
        </div>
        <span className={`badge ${mockPermutationResult.verdict === "reject" ? "bad" : "warn"}`}>{mockPermutationResult.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Actual Metric" value={mockPermutationResult.actualMetric.toFixed(4)} />
        <MetricCard label="Null Mean" value={mockPermutationResult.permutationMean.toFixed(4)} />
        <MetricCard label="Null Std" value={mockPermutationResult.permutationStd.toFixed(4)} />
        <MetricCard label="pValue" value={mockPermutationResult.pValue.toFixed(4)} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <div className="grid cols-4">
          <MetricCard label="Block Size" value={block.blockSize} />
          <MetricCard label="Block pValue" value={block.pValue.toFixed(4)} />
          <MetricCard label="Block Verdict" value={block.verdict} />
          <MetricCard label="Warning" value={block.warning ?? "none"} />
        </div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTableLite />
      </section>
    </>
  );
}

function DataTableLite() {
  const rows = [
    ["pValue > 0.05", "reject"],
    ["0.01 < pValue <= 0.05", "weak_pass"],
    ["pValue <= 0.01", "pass_to_next_validation"]
  ];
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Rule</th>
          <th>Verdict</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            <td>{row[0]}</td>
            <td>{row[1]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
