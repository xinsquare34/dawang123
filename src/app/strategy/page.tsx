export default function StrategyLabPage() {
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Strategy Lab</h2>
          <p>Only simulated observation, rejection, continued validation, and manual review candidate states</p>
        </div>
        <span className="badge good">researchOnlyDefault</span>
      </div>
      <section className="card">
        <div className="form-grid">
          <label>
            Strategy
            <select defaultValue="trend_momentum">
              <option value="trend_momentum">Trend Momentum Long / Short</option>
              <option value="mean_reversion">Range Mean Reversion Long / Short</option>
              <option value="hedge_vol_capture">Hedge Volatility Capture Simulator</option>
              <option value="breakout_filter">Breakout Quality Filter</option>
              <option value="rebate_auditor">Rebate Dependency Auditor</option>
            </select>
          </label>
          <label>
            Virtual Mode
            <select defaultValue="virtual_hedge">
              <option value="single_long">single long simulation</option>
              <option value="single_short">single short simulation</option>
              <option value="virtual_hedge">virtual hedge A/B</option>
            </select>
          </label>
          <label>
            Result State
            <select defaultValue="continue_validation">
              <option value="observe">simulated observation</option>
              <option value="reject">reject</option>
              <option value="continue_validation">continue validation</option>
              <option value="manual_review">manual review candidate</option>
            </select>
          </label>
          <label>
            Taker Fee
            <input value="0.0005" readOnly />
          </label>
          <label>
            Rebate Rate
            <input value="0.60" readOnly />
          </label>
          <label>
            Slippage Pct
            <input value="0.0005" readOnly />
          </label>
        </div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataGrid />
      </section>
    </>
  );
}

function DataGrid() {
  const rows = [
    ["Trend Momentum", "breakout quality required", "panic/new shock blocked"],
    ["Range Mean Reversion", "range regime required", "breakout/panic blocked"],
    ["Hedge Vol Capture", "virtual A/B only", "low liquidity/rebate dependency blocked"],
    ["Rebate Auditor", "audit only", "rejects rebate-led outcomes"]
  ];
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Module</th>
          <th>Gate</th>
          <th>Block Rule</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell) => (
              <td key={cell}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
